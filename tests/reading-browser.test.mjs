import assert from 'node:assert/strict';
import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { build, createFixtureWorkspace, read, root } from './helpers/fixture-site.mjs';

import { serveDist } from './helpers/serve-dist.mjs';

async function inspectReadability(page) {
  const colors = await page.evaluate(() => {
    const color = (selector, property) => getComputedStyle(document.querySelector(selector))[property];
    return {
      formula: color('.katex-html', 'color'),
      page: color('body', 'backgroundColor'),
      code: color('.expressive-code pre', 'backgroundColor'),
      token: color('.expressive-code .code span[style]', 'color'),
    };
  });
  const luminance = (rgb) => {
    const [red, green, blue] = rgb.match(/[\d.]+/g).slice(0, 3).map((value) => {
      const level = Number(value) / 255;
      return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const contrast = (first, second) => {
    const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b);
    return (high + 0.05) / (low + 0.05);
  };

  assert.ok(contrast(colors.formula, colors.page) >= 4.5, JSON.stringify(colors));
  assert.ok(contrast(colors.token, colors.code) >= 4.5, JSON.stringify(colors));
  return colors;
}

async function scrollToEnd(locator) {
  return locator.evaluate((element) => {
    const overflow = element.scrollWidth - element.clientWidth;
    element.scrollLeft = element.scrollWidth;
    return { overflow, scrollLeft: element.scrollLeft };
  });
}

test('technical reading fixtures render and behave correctly in Chromium', { timeout: 60_000 }, async (t) => {
  const { workspace, content } = createFixtureWorkspace(t);
  const fixtures = join(root, 'tests/fixtures/reading');
  const sample = read(join(fixtures, 'technical-reading.md'));
  const expectedBlocks = [...sample.matchAll(/^\x60{3}[^\n]+\n([\s\S]*?)^\x60{3}/gm)].map((match) => match[1].replace(/\n$/, ''));
  assert.equal(expectedBlocks.length, 6);
  cpSync(join(fixtures, 'reading-diagram.png'), join(content, 'blog/reading-diagram.png'));
  writeFileSync(join(content, 'blog/technical-reading.md'), sample);
  writeFileSync(join(content, 'blog/technical-reading-mdx.mdx'), sample.replace('验收文章"', 'MDX 验收文章"'));
  writeFileSync(join(content, 'blog/reading-time.md'), [
    '---',
    'title: "[测试] 阅读时间"',
    'description: "验证中英文计数，以及公式、代码、图片说明的排除规则。"',
    'publishedAt: "2026-11-28"',
    'category: engineering',
    '---',
    '',
    '字'.repeat(400),
    '',
    'word '.repeat(200).trimEnd(),
    '',
    `$${'word '.repeat(800)}$`,
    '',
    `![${'word '.repeat(800)}](./reading-diagram.png)`,
    '',
    '\x60\x60\x60text',
    'word '.repeat(800).trimEnd(),
    '\x60\x60\x60',
  ].join('\n'));

  const executablePath = process.env.READING_CHROME_PATH;
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  t.after(() => browser.close());
  t.diagnostic(`Chromium ${browser.version()}`);

  for (const base of ['/', '/phase3-test/']) {
    await t.test(`Markdown and MDX at ${base}`, async (visit) => {
      const result = build(workspace, base);
      assert.equal(result.status, 0, result.output);
      const origin = await serveDist(visit, join(workspace, 'dist'), base);
      const context = await browser.newContext({ colorScheme: 'dark', viewport: { width: 390, height: 840 } });
      visit.after(() => context.close());
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
      const page = await context.newPage();
      const problems = [];
      const katexFontResponses = [];
      let darkPalette;
      page.on('pageerror', (error) => problems.push(error.message));
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
        if (/\/KaTeX_[^/]+\.woff2$/.test(response.url())) katexFontResponses.push(response);
      });

      for (const id of ['technical-reading', 'technical-reading-mdx']) {
        await page.goto(`${origin}${base}blog/${id}/`);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('.katex math').count(), 7);
        assert.equal(await page.locator('.katex-display[tabindex="0"]').count(), 5);
        assert.equal(await page.locator('.katex-error, pre.astro-code').count(), 0);
        assert.equal(await page.locator('.expressive-code').count(), 6);
        assert.equal(await page.locator('.expressive-code .copy button[title="复制代码"]').count(), 6);
        assert.ok(await page.locator('.expressive-code .ec-line .ln').count() >= 16);
        assert.equal(await page.locator('.expressive-code .ec-line.mark').count(), 6);
        assert.deepEqual(await page.locator('.expressive-code figcaption .title').allTextContents(),
          ['sum.cpp', 'Sum.java', 'sum.py', 'sum.ts', 'example.sh', 'reading.txt']);

        const anchor = await page.getByRole('navigation', { name: '文章目录' }).getByRole('link', { name: '同名小节', exact: true }).last().getAttribute('href');
        const toc = await page.getByRole('navigation', { name: '文章目录' }).getByRole('link').all();
        const targets = await Promise.all(toc.map((link) => link.getAttribute('href')));
        const headingIds = await page.locator('.article-prose :is(h2,h3)').evaluateAll((headings) => headings.map((heading) => heading.id));
        assert.deepEqual(targets.map((url) => decodeURIComponent(url.slice(1))), headingIds);
        assert.equal(new Set(headingIds).size, headingIds.length);
        await page.locator(`nav a[href="${anchor}"]`).click();
        await page.waitForFunction((hash) => location.hash === hash && document.querySelector(':target')?.id === decodeURIComponent(hash.slice(1)), anchor);

        for (const image of await page.locator('article img').all()) {
          await image.scrollIntoViewIfNeeded();
          await image.evaluate((element) => element.decode());
        }
        for (const width of [320, 390, 768, 1280]) {
          await page.setViewportSize({ width, height: 840 });
          await page.evaluate(() => document.fonts.ready);
          const sizes = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            document: document.documentElement.scrollWidth,
            loadedImages: [...document.querySelectorAll('article img')].filter((image) => image.complete && image.naturalWidth > 0).length,
            oversizedImages: [...document.querySelectorAll('article img')].filter((image) => image.getBoundingClientRect().right > innerWidth + 1).length,
          }));
          assert.equal(sizes.document, sizes.viewport, `${id} at ${width}px`);
          assert.equal(sizes.loadedImages, 2, `${id} images at ${width}px`);
          assert.equal(sizes.oversizedImages, 0);
        }
        await page.setViewportSize({ width: 320, height: 840 });
        for (const overflow of [
          page.locator('.katex-display').last(),
          page.locator('.katex:not(.katex-display .katex)').last(),
          page.locator('.expressive-code pre').nth(3),
        ]) {
          const dimensions = await scrollToEnd(overflow);
          assert.ok(dimensions.overflow > 0 && dimensions.scrollLeft > 0, JSON.stringify(dimensions));
        }

        const picker = page.getByLabel('外观主题');
        await picker.selectOption('system');
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
        const dark = await inspectReadability(page);
        darkPalette = dark;
        await picker.selectOption('light');
        const light = await inspectReadability(page);
        assert.notEqual(light.code, dark.code);
        assert.notEqual(light.token, dark.token);
        assert.notEqual(light.formula, dark.formula);
        await page.reload();
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
        assert.deepEqual(await inspectReadability(page), light);

        const buttons = page.locator('.expressive-code .copy button');
        for (let index = 0; index < expectedBlocks.length; index++) {
          const button = buttons.nth(index);
          await page.evaluate(() => navigator.clipboard.writeText('clipboard test sentinel'));
          if (index === 0) {
            await button.focus();
            await page.keyboard.press('Enter');
          } else {
            await button.click();
          }
          await page.waitForFunction(async (expected) => (await navigator.clipboard.readText()) === expected, expectedBlocks[index]);
          assert.equal(await page.locator('.expressive-code .copy').nth(index).locator('.feedback').textContent(), '已复制');
        }
      }

      await page.goto(`${origin}${base}blog/reading-time/`);
      assert.equal(await page.getByText('约 2 分钟阅读', { exact: true }).count(), 1);
      assert.ok(katexFontResponses.length > 0, 'KaTeX fonts must be served locally');
      assert.ok(katexFontResponses.every((response) => response.ok() && response.url().startsWith(origin + base)));
      assert.deepEqual(problems, []);

      const noJs = await browser.newContext({ colorScheme: 'dark', javaScriptEnabled: false });
      try {
        const staticPage = await noJs.newPage();
        await staticPage.goto(`${origin}${base}blog/technical-reading/`);
        assert.equal(await staticPage.locator('html').getAttribute('data-theme'), null);
        assert.deepEqual(await inspectReadability(staticPage), darkPalette);
      } finally {
        await noJs.close();
      }
    });
  }
});
