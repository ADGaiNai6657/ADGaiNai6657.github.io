import assert from 'node:assert/strict';
import { appendFileSync, cpSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { profile } from '../src/data/profile.ts';
import { resolvePagesConfig } from '../src/lib/pages-config.mjs';
import { build, createFixtureWorkspace, read, root } from './helpers/fixture-site.mjs';
import { serveDist } from './helpers/serve-dist.mjs';

const sampleOwner = 'preview-owner';
const canonicalOrigin = `https://${sampleOwner}.github.io`;
const scenarios = [
  { repository: `${sampleOwner}/${sampleOwner}.github.io`, base: '/' },
  { repository: `${sampleOwner}/preview-project`, base: '/preview-project/' },
];
const details = ['blog/search-reading/', 'research/sample-paper/', 'project/sample-project/'];
const publicSections = ['', 'blog/', 'research/', 'project/', 'about/'];

test('an explicit GitHub Pages origin and root base override repository inference', () => {
  assert.deepEqual(resolvePagesConfig({
    PAGES_REPOSITORY: `${sampleOwner}/preview-project`, PAGES_SITE: 'https://example.invalid', PAGES_BASE: '',
  }), { site: 'https://example.invalid', base: '/' });
  assert.throws(() => resolvePagesConfig({ PAGES_BASE: '/a/../b' }), /URL path/);
});

async function pressTabUntil(page, locator) {
  for (let attempt = 0; attempt < 24; attempt++) {
    if (await locator.evaluate((element) => document.activeElement === element)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('Control is not reachable using Tab.');
}

async function keyboardChecks(page, site) {
  await page.goto(site);
  const skip = page.getByRole('link', { name: '跳至正文' });
  await pressTabUntil(page, skip);
  assert.equal(await skip.evaluate((element) => getComputedStyle(element).position), 'fixed');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');

  await page.goto(site);
  const picker = page.getByLabel('外观主题');
  await pressTabUntil(page, picker);
  await page.keyboard.press('End');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  const menu = page.locator('.mobile-nav summary');
  await pressTabUntil(page, menu);
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.mobile-nav').getAttribute('open'), '');
  const blog = page.locator('.mobile-nav').getByRole('link', { name: 'Blog', exact: true });
  await pressTabUntil(page, blog);
  await page.keyboard.press('Enter');
  await page.waitForURL(site + 'blog/');
  const category = page.getByLabel('分类', { exact: true });
  await pressTabUntil(page, category);
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector('[data-filter-empty]:visible');
  assert.equal(await page.locator('[data-filter-values]:visible').count(), 0);
  const reset = page.getByRole('button', { name: '清除筛选' });
  await pressTabUntil(page, reset);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-filter-empty]').hidden);
  assert.ok(await page.locator('[data-filter-values]:visible').count() > 0);

  await page.goto(site + 'blog/search-reading/');
  const toc = page.locator('details:has(nav[aria-label="文章目录"])');
  await pressTabUntil(page, toc.locator('summary'));
  await page.keyboard.press('Enter');
  assert.equal(await toc.getAttribute('open'), null);
  await page.keyboard.press('Enter');
  const heading = toc.getByRole('link', { name: '正文词语' });
  await pressTabUntil(page, heading);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector(':target')?.textContent === '正文词语');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
}

async function verifyFilters(page, site) {
  await page.goto(site + 'blog/');
  await page.getByRole('combobox', { name: '标签', exact: true }).selectOption('MDX');
  assert.equal(await page.locator('[data-filter-values]:visible').count(), 1);
  assert.match(await page.locator('[data-filter-values]:visible').textContent(), /MDX 文章/);

  await page.goto(site + 'project/');
  const visible = page.locator('[data-filter-values]:visible');
  assert.equal(await visible.count(), 3);
  await page.getByLabel('类型', { exact: true }).selectOption('示例工具');
  assert.equal(await visible.count(), 2);
  const status = page.getByLabel('状态', { exact: true });
  await status.selectOption('in-progress');
  assert.equal(await visible.count(), 0);
  for (const state of ['completed', 'archived']) {
    await status.selectOption(state);
    assert.equal(await visible.count(), 1);
  }
  await page.getByRole('button', { name: '清除筛选' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('[data-filter-values]')].every((node) => !node.hidden));
}

async function verifyThemeAndFallbacks(browser, site) {
  const manual = await browser.newContext({ colorScheme: 'light' });
  const noJs = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'dark' });
  try {
    const page = await manual.newPage();
    await page.goto(site);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.getByLabel('外观主题').selectOption('light');
    const next = await manual.newPage();
    await next.goto(site + 'about/');
    assert.equal(await next.locator('html').getAttribute('data-theme'), 'light');

    await manual.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new Error('Test: no storage'); },
    }));
    await page.reload();
    await page.getByLabel('外观主题').selectOption('light');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');

    const staticPage = await noJs.newPage();
    await staticPage.goto(site + 'project/');
    assert.equal(await staticPage.locator('[data-filter-values]:visible').count(), 3);
    assert.equal(await staticPage.locator('html').getAttribute('data-theme'), null);
    assert.equal(await staticPage.evaluate(() => getComputedStyle(document.body).colorScheme), 'dark');
  } finally {
    await Promise.all([manual.close(), noJs.close()]);
  }
}

async function getXml(page, url, main) {
  return page.evaluate(async ({ url, main }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`XML returned ${response.status}`);
    const doc = new DOMParser().parseFromString(await response.text(), 'application/xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== main) {
      throw new Error(`Invalid ${main} XML`);
    }
    return {
      paths: [...doc.querySelectorAll('loc')].map((node) => node.textContent),
      links: [...doc.querySelectorAll('item link')].map((node) => node.textContent),
    };
  }, { url, main });
}

async function verifyLinks(page, site, paths) {
  return page.evaluate(async ({ site, paths, canonicalOrigin }) => {
    const root = new URL(site);
    const checked = new Map();
    const broken = [];
    const external = new Set();

    function load(url) {
      url.hash = '';
      if (!checked.has(url.href)) checked.set(url.href, fetch(url));
      return checked.get(url.href);
    }

    for (const path of paths) {
      const current = new URL(path, site);
      const response = await load(current);
      const doc = new DOMParser().parseFromString(await response.clone().text(), 'text/html');
      for (const node of doc.querySelectorAll('a[href], link[href], script[src], img[src], meta[property="og:image"]')) {
        const source = node.getAttribute('href') ?? node.getAttribute('src') ?? node.getAttribute('content');
        if (!source) continue;
        const url = new URL(source, current);
        if (url.origin === canonicalOrigin) {
          url.host = root.host;
          url.protocol = root.protocol;
        }
        if (url.origin !== root.origin) {
          external.add(url.href);
          continue;
        }
        if (!url.pathname.startsWith(root.pathname)) broken.push(`Outside base: ${path} → ${source}`);
        const hash = url.hash;
        const target = await load(url);
        if (!target.ok) broken.push(`${target.status}: ${path} → ${source}`);
        if (hash && target.ok) {
          const html = new DOMParser().parseFromString(await target.clone().text(), 'text/html');
          if (!html.getElementById(decodeURIComponent(hash.slice(1)))) broken.push(`Missing anchor: ${path} → ${source}`);
        }
      }
    }
    return { broken, external: [...external].sort(), requestCount: checked.size };
  }, { site, paths, canonicalOrigin });
}

async function searchFor(page, site, query) {
  await page.goto(site + 'search/');
  await page.getByLabel('关键词').focus();
  await page.keyboard.insertText(query);
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-state="results"], [data-state="empty"], [data-state="error"]');
}

test('Pages fixtures pass indexing, metadata, accessibility and navigation checks', { timeout: 120_000 }, async (t) => {
  const { workspace, content } = createFixtureWorkspace(t);
  cpSync(join(root, 'tests/fixtures/content'), content, { recursive: true });
  appendFileSync(join(content, 'blog/sample-draft.md'), '\nuniqueexcludedzqxjournal\n');
  cpSync(join(root, 'tests/fixtures/pages/search-reading.md'), join(content, 'blog/search-reading.md'));
  cpSync(join(root, 'tests/fixtures/reading/technical-reading.md'), join(content, 'blog/technical-reading.md'));
  const image = join(root, 'tests/fixtures/reading/reading-diagram.png');
  cpSync(image, join(content, 'blog/reading-diagram.png'));
  cpSync(image, join(content, 'projects/sample-cover.png'));
  const executablePath = process.env.READING_CHROME_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  t.after(() => browser.close());
  t.diagnostic(`Chromium ${browser.version()}`);
  const axeSource = read(join(root, 'node_modules/axe-core/axe.min.js'));

  for (const { repository, base } of scenarios) {
    await t.test(repository, async (visit) => {
      const result = build(workspace, '/', { PAGES_REPOSITORY: repository, PAGES_SITE: '', PAGES_BASE: '' });
      assert.equal(result.status, 0, result.output);
      assert.match(result.output, /Indexed 11 detail pages/);
      const dist = join(workspace, 'dist');
      const entries = readdirSync(dist, { recursive: true });
      const paths = entries.filter((path) => path.endsWith('.html')).map((path) => path.replace(/index\.html$/, ''));
      const artifactBytes = entries.reduce((bytes, path) => {
        const file = statSync(join(dist, path));
        return bytes + (file.isFile() ? file.size : 0);
      }, 0);
      const origin = await serveDist(visit, dist, base);
      const site = origin + base;

      const context = await browser.newContext({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
      context.setDefaultTimeout(8_000);
      visit.after(() => context.close());
      const page = await context.newPage();
      const failedRequests = [];
      page.on('response', (response) => {
        if (response.status() >= 400 && !response.url().endsWith('/missing-page/')) failedRequests.push(response.url());
      });

      for (const route of ['', 'blog/technical-reading/']) {
        assert.equal((await page.goto(site + route, { waitUntil: 'networkidle' })).status(), 200);
        const metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const resources = performance.getEntriesByType('resource');
          return {
            loadMs: Math.round(nav.loadEventEnd),
            requests: resources.length + 1,
            encodedBytes: nav.encodedBodySize + resources.reduce((sum, resource) => sum + resource.encodedBodySize, 0),
            searchRequests: resources.filter((resource) => resource.name.includes('/pagefind/')).length,
          };
        });
        assert.equal(metrics.searchRequests, 0);
        visit.diagnostic(JSON.stringify({ route: base + route, viewport: 360, artifactBytes, ...metrics }));
      }

      for (const route of [...publicSections, ...details, 'search/']) {
        assert.equal((await page.goto(site + route)).status(), 200, route);
        assert.equal(await page.locator('h1').count(), 1, route);
        assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
        if (route !== 'search/') {
          const canonical = canonicalOrigin + base + route;
          assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), canonical);
          assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), canonical);
          assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), await page.title());
          assert.ok(await page.locator('meta[name=description]').getAttribute('content'));
        }
        if (details.includes(route)) {
          assert.equal((await page.reload()).status(), 200, route);
          assert.equal(await page.locator('meta[property="og:type"]').getAttribute('content'), 'article');
        }
      }
      await page.goto(site + 'project/sample-project/');
      const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
      assert.ok(ogImage.startsWith(canonicalOrigin + base + '_astro/'), ogImage);
      assert.equal((await page.request.get(ogImage.replace(canonicalOrigin, origin))).status(), 200);
      assert.ok(await page.locator('article img').getAttribute('srcset'));

      const notFound = await page.goto(site + 'missing-page/');
      assert.equal(notFound.status(), 404);
      assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex, follow');
      assert.equal(await page.getByRole('link', { name: '返回首页' }).getAttribute('href'), base);

      const rss = await getXml(page, site + 'rss.xml', 'rss');
      assert.deepEqual(rss.links.map((link) => new URL(link).pathname), [
        base + 'blog/search-reading/', base + 'blog/technical-reading/', base + 'blog/sample-a/',
        base + 'blog/sample-b/', base + 'blog/sample-older/',
      ]);
      const sitemapIndex = await getXml(page, site + 'sitemap-index.xml', 'sitemapindex');
      assert.deepEqual(sitemapIndex.paths, [canonicalOrigin + base + 'sitemap-0.xml']);
      const sitemap = await getXml(page, site + 'sitemap-0.xml', 'urlset');
      assert.deepEqual(sitemap.paths.sort(), paths.filter((path) => !['404.html', 'search/'].includes(path))
        .map((path) => canonicalOrigin + base + path).sort());

      await page.goto(site);
      const links = await verifyLinks(page, site, paths);
      assert.deepEqual(links.broken, []);
      const profileLinks = [profile.githubProfile, profile.githubRepositories, profile.email && `mailto:${profile.email}`]
        .filter(Boolean)
        .map((url) => new URL(url).href);
      assert.ok(profileLinks.every((url) => links.external.includes(url)));
      const unexpectedExternal = links.external.filter((url) => !profileLinks.includes(url)
        && !url.startsWith('https://example.invalid/') && !url.startsWith('https://doi.org/10.0000/'));
      assert.deepEqual(unexpectedExternal, []);
      visit.diagnostic(JSON.stringify({ checkedUrls: links.requestCount, fixtureExternalLinks: links.external.length }));

      for (const query of ['离散傅里叶变换', 'Astro 架构混合查询', '搜索验收']) {
        await searchFor(page, site, query);
        assert.equal(await page.locator('[data-search-status]').getAttribute('data-state'), 'results', query);
        const match = page.getByRole('link', { name: '[示例] 搜索验收', exact: true });
        assert.equal(await match.getAttribute('href'), site + 'blog/search-reading/');
        if (query === '搜索验收') {
          await match.focus();
          await page.keyboard.press('Enter');
          await page.waitForURL(site + 'blog/search-reading/');
        }
      }
      for (const query of ['无匹配词QZK', 'uniqueexcludedzqxjournal']) {
        await searchFor(page, site, query);
        assert.equal(await page.locator('[data-search-status]').getAttribute('data-state'), 'empty', query);
      }
      const indexEntries = await page.evaluate(async (bundle) => {
        const index = await import(bundle);
        const { results } = await index.search(null);
        const records = await Promise.all(results.map((result) => result.data()));
        return records.map(({ url, content }) => ({ url, content }));
      }, site + 'pagefind/pagefind.js');
      assert.equal(indexEntries.length, 11);
      assert.ok(indexEntries.every(({ url, content }) => /\/(blog|research|project)\/[^/]+\/$/.test(url)
        && !/跳至正文|社交与联系|文章目录|相关文章|uniqueexcludedzqxjournal/.test(content)));

      await keyboardChecks(page, site);
      await verifyFilters(page, site);
      await verifyThemeAndFallbacks(browser, site);
      for (const width of [320, 360, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        for (const route of ['', 'blog/', 'search/', 'blog/technical-reading/']) {
          await page.goto(site + route);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `${route} ${width}px`);
        }
      }
      await page.setViewportSize({ width: 720, height: 800 });
      for (const route of ['', 'blog/technical-reading/']) {
        await page.goto(site + route);
        assert.equal(await page.evaluate(() => {
          document.documentElement.style.zoom = '2';
          return document.documentElement.scrollWidth;
        }), 720, `200% layout zoom at ${route || 'Home'}`);
      }
      await page.setViewportSize({ width: 360, height: 800 });
      for (const theme of ['light', 'dark']) {
        await page.getByLabel('外观主题').selectOption(theme);
        for (const route of ['', 'about/', 'blog/', 'blog/technical-reading/', 'search/']) {
          await page.goto(site + route);
          await page.waitForFunction(() => [...document.querySelectorAll('.expressive-code pre')].every((block) =>
            block.scrollWidth <= block.clientWidth || block.hasAttribute('tabindex'),
          ));
          await page.addScriptTag({ content: axeSource });
          const violations = await page.evaluate(async () => {
            const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
            return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }));
          });
          assert.deepEqual(violations, [], `${route} ${theme}`);
        }
      }
      assert.deepEqual(failedRequests, []);

      const offline = await context.newPage();
      await offline.route('**/pagefind/pagefind.js', async (route) => {
        await offline.waitForSelector('[data-state="loading"]');
        await route.abort();
      });
      await searchFor(offline, site, '离散傅里叶变换');
      assert.equal(await offline.locator('[data-search-status]').getAttribute('data-state'), 'error');
      assert.match(await offline.getByRole('status').textContent(), /暂时不可用/);
    });
  }
});


test('audit regressions at /audit/ and 320px', { timeout: 60_000 }, async (t) => {
  const { workspace, content } = createFixtureWorkspace(t);
  const longToken = 'LongUnbrokenToken'.repeat(9).slice(0, 140);
  const term = 'qquniquereadingbatchxx';
  for (let index = 1; index <= 21; index++) {
    const id = String(index).padStart(2, '0');
    const links = index === 1
      ? '\n[研究](/research/)\n\n[另一篇](../audit-02/)\n\n[正文](#正文)\n\n[已含前缀](/audit/project/)\n\n<a href="/about/">HTML 正文链接</a>\n'
      : index === 2 ? '\n[Markdown 研究链接](/research/)\n' : '';
    writeFileSync(join(content, 'blog', `audit-${id}.${index === 1 ? 'mdx' : 'md'}`), [
      '---',
      `title: "搜索验收 ${id}"`,
      'description: "只在临时构建中使用。"',
      'publishedAt: "2026-12-01"',
      'category: engineering',
      `tags: [${longToken}]`,
      '---',
      '',
      '## 正文',
      '',
      term,
      links,
    ].join('\n'));
  }
  writeFileSync(join(content, 'projects', 'audit-project.md'), [
    '---',
    'title: "项目验收"',
    'description: "只在临时构建中使用。"',
    'publishedAt: "2026-12-01"',
    'status: completed',
    `type: "${longToken}"`,
    `stack: [${longToken}]`,
    '---',
    '',
    '## 正文',
  ].join('\n'));

  const result = build(workspace, '/audit/');
  assert.equal(result.status, 0, result.output);
  const origin = await serveDist(t, join(workspace, 'dist'), '/audit/');
  const site = origin + '/audit/';
  const executablePath = process.env.READING_CHROME_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true });

  for (const route of ['blog/', 'blog/audit-01/', 'project/', 'project/audit-project/']) {
    assert.equal((await page.goto(site + route)).status(), 200);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, route);
    assert.ok((await page.locator('main').textContent()).includes(longToken));
  }

  assert.equal(await page.getByText('项目封面待补充。', { exact: true }).count(), 1);
  assert.equal(await page.locator('header nav a[href="/audit/project/"][aria-current="page"]').count(), 2);
  assert.equal(await page.getByRole('link', { name: '返回项目' }).getAttribute('href'), '/audit/project/');

  await page.goto(site + 'blog/audit-01/');
  assert.equal(await page.getByRole('link', { name: '研究', exact: true }).getAttribute('href'), '/audit/research/');
  assert.equal(await page.getByRole('link', { name: '已含前缀' }).getAttribute('href'), '/audit/project/');
  assert.equal(await page.getByRole('link', { name: 'HTML 正文链接' }).getAttribute('href'), '/audit/about/');
  assert.equal(await page.getByRole('link', { name: '另一篇' }).getAttribute('href'), '../audit-02/');
  await page.getByRole('link', { name: '研究', exact: true }).click();
  await page.waitForURL(site + 'research/');
  assert.equal((await page.reload()).status(), 200);
  await page.goto(site + 'blog/audit-02/');
  assert.equal(await page.getByRole('link', { name: 'Markdown 研究链接' }).getAttribute('href'), '/audit/research/');

  await searchFor(page, site, term);
  const links = page.locator('[data-search-results] a');
  assert.equal(await links.count(), 20);
  assert.match(await page.getByRole('status').textContent(), /显示 20 条结果，共 21 条/);
  const more = page.getByRole('button', { name: '加载更多结果' });
  await more.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('[data-search-results] a').length === 21);
  const hrefs = await links.evaluateAll((nodes) => nodes.map((anchor) => anchor.href));
  assert.equal(new Set(hrefs).size, 21);
  assert.match(await page.getByRole('status').textContent(), /显示 21 条结果，共 21 条/);
  assert.equal(await more.isVisible(), false);
  assert.equal(await links.last().evaluate((node) => document.activeElement === node), true);
  await page.keyboard.press('Enter');
  await page.waitForURL(hrefs.at(-1));
  assert.equal((await page.reload()).status(), 200);
});
