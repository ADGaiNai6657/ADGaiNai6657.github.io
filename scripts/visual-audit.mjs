// Visual-system audit: geometry, typography, contrast, axe, screenshots.
// Usage: node scripts/visual-audit.mjs [baseUrl]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:4321/';
const outDir = join(process.cwd(), 'variant-shots', 'redesign');
mkdirSync(outDir, { recursive: true });

const routes = ['/', '/blog/', '/research/', '/project/', '/about/', '/search/', '/research/cdc-ibnr-rd/', '/research/cdc-research-overview/', '/project/a07-confidential-computing/'];
const widths = [1920, 1440, 768, 390];
const failures = [];
const report = [];

function luminance(rgb) {
  const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map((v) => {
    const x = Number(v) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (hi + 0.05) / (lo + 0.05);
}

const browser = await chromium.launch(process.env.READING_CHROME_PATH ? { executablePath: process.env.READING_CHROME_PATH } : { channel: 'chrome' });
const axeSource = readFileSync(join(process.cwd(), 'node_modules/axe-core/axe.min.js'), 'utf8');

for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => failures.push(`pageerror ${theme}: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`); });

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(base + route.replace(/^\//, ''), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const m = await page.evaluate(() => {
        const cs = (sel, prop) => { const el = document.querySelector(sel); return el ? getComputedStyle(el)[prop] : null; };
        const h1 = document.querySelector('h1');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          bodyBg: cs('body', 'backgroundColor'),
          bodyColor: cs('body', 'color'),
          muted: cs('.meta-label', 'color'),
          accent: cs('a.text-accent, .text-accent', 'color'),
          h1Size: h1 ? getComputedStyle(h1).fontSize : null,
          h1Weight: h1 ? getComputedStyle(h1).fontWeight : null,
          h1Family: h1 ? getComputedStyle(h1).fontFamily.split(',')[0] : null,
          navSize: cs('header nav a', 'fontSize'),
          proseSize: cs('.article-prose', 'fontSize'),
          proseLh: cs('.article-prose', 'lineHeight'),
          entrySize: cs('article h2 a, article h3 a', 'fontSize'),
          containerWidth: cs('.site-container', 'width'),
          h1Count: document.querySelectorAll('h1').length,
        };
      });
      if (m.scrollWidth > m.clientWidth + 1) failures.push(`overflow ${theme} ${width} ${route}: ${m.scrollWidth}>${m.clientWidth}`);
      if (m.h1Count !== 1) failures.push(`h1 count ${m.h1Count} at ${route}`);
      for (const [name, fg] of [['ink', m.bodyColor], ['muted', m.muted], ['accent', m.accent]]) {
        if (!fg) continue;
        const ratio = contrast(fg, m.bodyBg);
        if (ratio < 4.5) failures.push(`contrast ${name} ${theme} ${route}: ${ratio.toFixed(2)}`);
      }
      if (width === 1440) report.push({ theme, route, ...m });
      const shotName = `${route === '/' ? 'home' : route.replaceAll('/', '-').replace(/^-|-$/g, '')}-${width}-${theme}`;
      if ((width === 1440 || width === 390 || width === 1920 || width === 768) && (route === '/' || route === '/research/' || route === '/blog/' || route === '/project/' || route === '/about/' || route === '/research/cdc-ibnr-rd/')) {
        await page.screenshot({ path: join(outDir, `${shotName}.png`), fullPage: route !== '/', animations: 'disabled' });
        if (route === '/') await page.screenshot({ path: join(outDir, `${shotName}-viewport.png`), animations: 'disabled' });
      }
    }
  }

  // axe at mobile width, both themes
  await page.setViewportSize({ width: 390, height: 840 });
  for (const route of ['/', '/blog/', '/research/', '/project/', '/about/', '/research/cdc-ibnr-rd/', '/search/']) {
    await page.goto(base + route.replace(/^\//, ''), { waitUntil: 'networkidle' });
    await page.addScriptTag({ content: axeSource });
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }));
    });
    if (violations.length) failures.push(`axe ${theme} ${route}: ${JSON.stringify(violations)}`);
  }
  await context.close();
}

// 200% zoom regression
const zoomContext = await browser.newContext({ viewport: { width: 720, height: 800 } });
const zoomPage = await zoomContext.newPage();
for (const route of ['/', '/research/cdc-ibnr-rd/']) {
  await zoomPage.goto(base + route.replace(/^\//, ''));
  const sw = await zoomPage.evaluate(() => { document.documentElement.style.zoom = '2'; return document.documentElement.scrollWidth; });
  if (sw !== 720) failures.push(`zoom200 ${route}: ${sw}`);
}
await zoomContext.close();
await browser.close();

console.log(JSON.stringify(report, null, 1));
if (failures.length) {
  console.error('FAILURES:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('AUDIT OK — screenshots in', outDir);
