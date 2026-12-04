import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium, firefox, webkit } from 'playwright-core';
import { build, createFixtureWorkspace, root } from './helpers/fixture-site.mjs';
import { serveDist } from './helpers/serve-dist.mjs';

const engines = { chromium, firefox, webkit };
const widths = [390, 768, 1024, 1440];
const themes = ['light', 'dark'];
const bases = ['/', '/rc-preview/'];
const screenshotDirectory = process.env.RC_SCREENSHOTS === '1'
  ? join(root, 'docs/acceptance-screenshots')
  : undefined;

function addFixtures(content) {
  cpSync(join(root, 'tests/fixtures/content'), content, { recursive: true });
  cpSync(join(root, 'tests/fixtures/pages/search-reading.md'), join(content, 'blog/search-reading.md'));
  cpSync(join(root, 'tests/fixtures/reading/technical-reading.md'), join(content, 'blog/technical-reading.md'));
  const image = join(root, 'tests/fixtures/reading/reading-diagram.png');
  cpSync(image, join(content, 'blog/reading-diagram.png'));
  cpSync(image, join(content, 'projects/sample-cover.png'));
}

async function keyboardSearch(page, site, capture) {
  const response = await page.goto(site + 'search/');
  assert.equal(response.status(), 200);
  await page.getByLabel('关键词').focus();
  await page.keyboard.insertText('离散傅里叶变换');
  await page.keyboard.press('Enter');
  const link = page.getByRole('link', { name: '[示例] 搜索验收', exact: true });
  await link.waitFor();
  if (capture) await screenshot(page, 'chromium-search-390-dark');
  await link.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(site + 'blog/search-reading/');
}

async function verifyInteractions(page, context, site, engine, capture) {
  await page.goto(site);
  const skip = page.getByRole('link', { name: '跳至正文' });
  await skip.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
  await page.getByLabel('外观主题').selectOption('dark');
  await page.goto(site + 'blog/technical-reading/');
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await page.locator('.katex math').count(), 7);
  assert.equal(await page.locator('.expressive-code').count(), 6);

  const toc = page.getByRole('navigation', { name: '文章目录' });
  const sameHeading = toc.getByRole('link', { name: '同名小节', exact: true }).last();
  const target = await sameHeading.getAttribute('href');
  await sameHeading.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction((hash) => document.querySelector(':target')?.id === decodeURIComponent(hash.slice(1)), target);

  const button = page.getByRole('button', { name: '复制代码' }).first();
  if (engine === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(site).origin });
  }
  await button.focus();
  await page.keyboard.press('Enter');
  await page.getByText('已复制', { exact: true }).waitFor();
  if (engine === 'chromium') {
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), [
      '#include <iostream>', 'int main() {', "    std::cout << (2 + 3) << '\\n';", '}',
    ].join('\n'));
  }
  await keyboardSearch(page, site, capture);
  await page.getByLabel('外观主题').selectOption('system');
}

async function screenshot(page, name) {
  if (!screenshotDirectory) return;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(screenshotDirectory, name + '.png'), animations: 'disabled' });
}

test('release candidate browser matrix', { timeout: 300_000 }, async (t) => {
  const { workspace, content } = createFixtureWorkspace(t);
  addFixtures(content);
  if (screenshotDirectory) mkdirSync(screenshotDirectory, { recursive: true });

  for (const base of bases) {
    const result = build(workspace, base);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, /Indexed 11 detail pages/);
    const dist = join(workspace, 'dist');
    const detailPaths = readdirSync(dist, { recursive: true }).filter((name) =>
      /^(blog|research|project)\/[^/]+\/index\.html$/.test(name)).map((name) => name.replace(/index\.html$/, ''));
    assert.equal(detailPaths.length, 11);
    await t.test(`Pages ${base}`, async (deployment) => {
      const origin = await serveDist(deployment, dist, base);
      const site = origin + base;
      for (const [engine, type] of Object.entries(engines)) {
        if (process.env.RC_BROWSER && process.env.RC_BROWSER !== engine) continue;
        await deployment.test(engine, async (visit) => {
          const browser = await type.launch();
          visit.after(() => browser.close());
          visit.diagnostic(`${engine} ${browser.version()}`);
          const faults = [];
          for (const theme of themes) {
            const context = await browser.newContext({ colorScheme: theme });
            try {
              context.setDefaultTimeout(7_000);
              const page = await context.newPage();
              page.on('pageerror', (error) => faults.push(error.message));
              page.on('console', (message) => {
                if (message.type() === 'error' && !message.text().includes('404')) faults.push(message.text());
              });
              page.on('requestfailed', (request) => {
                // Resizing and navigation can cancel a pending responsive-image request.
                const error = request.failure()?.errorText ?? '';
                if (!/ABORT|cancel/i.test(error)) faults.push(`${error} ${request.url()}`);
              });
              page.on('response', (response) => {
                if (response.status() >= 400 && response.url() !== site + 'release-missing/') {
                  faults.push(`${response.status()} ${response.url()}`);
                }
              });

              for (const width of widths) {
                await page.setViewportSize({ width, height: 900 });
                for (const route of ['', 'blog/', 'research/', 'project/', 'about/', 'search/', ...detailPaths]) {
                  assert.equal((await page.goto(site + route)).status(), 200, route);
                  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
                  assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
                  assert.equal(await page.locator('h1').count(), 1, route);
                  const geometry = await page.evaluate(() => ({
                    width: document.documentElement.clientWidth,
                    content: document.documentElement.scrollWidth,
                  }));
                  assert.ok(geometry.content <= geometry.width + 1, `${engine} ${width} ${theme} ${route}: ${JSON.stringify(geometry)}`);
                  if (detailPaths.includes(route)) assert.equal((await page.reload()).status(), 200, route);
                  if (base !== '/' && width === 1440 && theme === 'light' && route === '') {
                    await screenshot(page, `${engine}-home-1440-light`);
                  }
                  if (base !== '/' && width === 390 && theme === 'dark' && route === 'blog/technical-reading/') {
                    await page.locator('.article-prose .katex-display').first().scrollIntoViewIfNeeded();
                    await screenshot(page, `${engine}-reading-390-dark`);
                  }
                  if (base !== '/' && engine === 'chromium' && width === 390 && theme === 'light' && route === 'project/sample-project/') {
                    await screenshot(page, 'chromium-project-390-light');
                  }
                }
                assert.equal((await page.goto(site + 'release-missing/')).status(), 404);
                assert.equal(await page.getByRole('link', { name: '返回首页' }).getAttribute('href'), base);
              }
              await page.setViewportSize({ width: 390, height: 900 });
              if (theme === 'light') await verifyInteractions(page, context, site, engine, base !== '/' && engine === 'chromium');
            } finally {
              await context.close();
            }
          }
          assert.deepEqual([...new Set(faults)], []);
          visit.diagnostic('8 viewport/theme states; 17 routes; all 11 detail routes also refreshed');
        });
      }
    });
  }
});
