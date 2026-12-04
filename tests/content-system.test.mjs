import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { build, createFixtureWorkspace, read, root } from './helpers/fixture-site.mjs';

const fixtures = join(root, 'tests/fixtures/content');

function verifySite(workspace, base = '') {
  const page = (route = '') => read(join(workspace, 'dist', route, 'index.html'));
  const home = page();
  assert.match(home, /示例.*项目占位/);
  assert.match(home, /示例.*论文阅读卡片/);
  assert.doesNotMatch(home, /进行中的条目|博客草稿|实验草稿/);

  const blog = page('blog');
  const articleLinks = [...blog.matchAll(/href="[^"]*\/blog\/(sample-[a-z]+)\/"/g)].map((match) => match[1]);
  assert.deepEqual(articleLinks, ['sample-a', 'sample-b', 'sample-older']);
  assert.match(blog, /name="category"/);
  assert.match(blog, /name="tag"/);
  assert.match(blog, /value="programming"[^>]*>编程/);
  assert.match(blog, /value="engineering"[^>]*>工程实践/);
  assert.match(blog, /value="MDX"/);
  assert.doesNotMatch(blog, /草稿专用标签|博客草稿/);

  const detail = page('blog/sample-a');
  assert.match(detail, /仅用于验证 Markdown 渲染/);
  assert.match(detail, /datetime="2026-11-20"/);
  assert.match(detail, /datetime="2026-11-21"/);
  assert.match(detail, /约 1 分钟阅读/);
  const anchors = [...detail.matchAll(/href="#(%[^"]+)"/g)].map((match) => decodeURIComponent(match[1]));
  const headingIds = [...detail.matchAll(/<h[23] id="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(anchors, headingIds);
  assert.equal(new Set(headingIds).size, 3);
  assert.ok(detail.includes(`href="${base}/blog/sample-b/" rel="prev"`), detail.match(/<a href="[^"]+" rel="prev"[^>]*>/)?.[0]);
  assert.doesNotMatch(detail, /rel="next"/);
  const related = detail.split('相关文章')[1];
  assert.ok(related.includes(`href="${base}/blog/sample-older/"`));
  assert.ok(related.indexOf('较早文章') < related.indexOf('MDX 文章'));
  assert.doesNotMatch(related, /博客草稿|中文文章/);
  const mdx = page('blog/sample-b');
  assert.match(mdx, /<span>仅用于验证 MDX 内容渲染。<\/span>/);
  assert.ok(mdx.includes(`href="${base}/blog/sample-older/" rel="prev"`));
  assert.ok(mdx.includes(`href="${base}/blog/sample-a/" rel="next"`));
  const older = page('blog/sample-older');
  assert.doesNotMatch(older, /文章目录|rel="prev"/);
  assert.match(older, /rel="next"/);

  const research = page('research');
  for (const [kind, id] of [['paper', 'paper'], ['experiment', 'experiment'], ['note', 'note']]) {
    const section = research.match(new RegExp(`<section id="${kind}"[^>]*>(.*?)</section>`, 's'));
    assert.ok(section?.[1].includes(`href="${base}/research/sample-${id}/"`), kind);
  }
  const paper = page('research/sample-paper');
  assert.match(paper, /论文题目占位/);
  assert.match(paper, /作者占位/);
  assert.match(paper, /会议占位/);
  assert.match(paper, /https:\/\/doi.org\/10.0000\/schema-fixture/);
  assert.match(paper, /https:\/\/example.invalid\/repository/);
  assert.ok(paper.includes(`href="${base}/research/sample-experiment/"`));
  assert.doesNotMatch(paper, /实验草稿|sample-draft-experiment/);
  assert.match(page('research/sample-experiment'), /校验用常量/);

  const projects = page('project');
  assert.match(projects, /name="status"/);
  assert.match(projects, /name="type"/);
  for (const label of ['已完成', '进行中', '已归档', '示例工具', '示例站点']) {
    assert.ok(projects.includes(label), label);
  }
  const project = page('project/sample-project');
  assert.match(project, /TypeScript/);
  assert.match(project, /https:\/\/example.invalid\/project/);
  assert.match(project, /https:\/\/example.invalid\/demo/);
  assert.match(project, /alt="\[示例\] 项目封面占位"/);
  assert.equal(existsSync(join(workspace, 'dist/blog/sample-draft')), false);
  assert.equal(existsSync(join(workspace, 'dist/research/sample-draft-experiment')), false);
}

test('content collections generate isolated static pages and reject invalid entries', async (t) => {
  const { workspace, content } = createFixtureWorkspace(t);
  cpSync(fixtures, content, { recursive: true });
  // Deterministic 8 × 8 PNG for testing Astro's local image validation and output.
  writeFileSync(join(content, 'projects/sample-cover.png'), Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEElEQVR4nGNg0F+OHQ0tCQC+NDWB8YMpsgAAAABJRU5ErkJggg==',
    'base64',
  ));

  await t.test('renders Markdown, MDX, listings, details, navigation and related experiments at the site root', () => {
    const result = build(workspace);
    assert.equal(result.status, 0, result.output);
    verifySite(workspace);
  });

  await t.test('preserves collection detail URLs at a Pages subpath', () => {
    const result = build(workspace, '/phase2-test/');
    assert.equal(result.status, 0, result.output);
    verifySite(workspace, '/phase2-test');
  });

  await t.test('keeps the home and research links distinct when the Pages base is a section name', () => {
    const path = join(content, 'blog/sample-a.md');
    const source = read(path);
    writeFileSync(path, source + '\n[首页正文链接](/)\n\n[研究正文链接](/research/)\n');
    try {
      const result = build(workspace, '/research/');
      assert.equal(result.status, 0, result.output);
      const detail = read(join(workspace, 'dist/blog/sample-a/index.html'));
      assert.match(detail, /href="\/research\/"[^>]*>首页正文链接/);
      assert.match(detail, /href="\/research\/research\/"[^>]*>研究正文链接/);
      verifySite(workspace, '/research');
    } finally {
      writeFileSync(path, source);
    }
  });

  await t.test('omits article navigation when only one published article exists', () => {
    const paths = ['blog/sample-b.mdx', 'blog/sample-older.md'];
    for (const path of paths) rmSync(join(content, path));
    try {
      const result = build(workspace);
      assert.equal(result.status, 0, result.output);
      const detail = read(join(workspace, 'dist/blog/sample-a/index.html'));
      assert.doesNotMatch(detail, /文章导航|相关文章|rel="(?:prev|next)"/);
    } finally {
      for (const path of paths) cpSync(join(fixtures, path), join(content, path));
    }
  });

  const blogFixture = read(join(fixtures, 'blog/sample-a.md'));
  const researchFixture = read(join(fixtures, 'research/sample-paper.md'));
  const projectFixture = read(join(fixtures, 'projects/sample-project.md'));
  const cases = [
    ['required fields', 'blog/invalid.md', blogFixture.replace(/^title:.*\n/m, ''), /invalid.*data|title/i],
    ['categories', 'blog/invalid.md', blogFixture.replace('category: programming', 'category: nonexistent'), /category/],
    ['calendar dates', 'blog/invalid.md', blogFixture.replace('2026-11-20', '2026-02-30'), /publishedAt/],
    ['reverse dates', 'blog/invalid.md', blogFixture.replace('2026-11-21', '2026-11-19'), /updatedAt must be on or after/],
    ['project URLs', 'projects/invalid.md', projectFixture.replace('https://example.invalid/demo', 'ftp://example.invalid/demo'), /demoUrl/],
    ['project statuses', 'projects/invalid.md', projectFixture.replace('status: completed', 'status: nonexistent'), /status/],
    ['cover images', 'projects/invalid.md', projectFixture.replace('sample-cover.png', 'missing.png'), /missing\.png/],
    ['unknown experiment references', 'research/invalid.md', researchFixture.replace('sample-experiment, sample-draft-experiment', 'missing-experiment'), /relatedExperiments.*missing-experiment/],
    ['references to the wrong research kind', 'research/invalid.md', researchFixture.replace('sample-experiment, sample-draft-experiment', 'sample-note'), /relatedExperiments.*sample-note/],
    ['duplicate content IDs', 'blog/sample-a.mdx', blogFixture, /duplicate/i],
    ['missing relative content links', 'blog/invalid.md', blogFixture + '\n[缺失条目](../missing-article/)\n', /Broken content links:[\s\S]*blog\/invalid\/index.html: "\.\.\/missing-article\/" \(target does not exist\)/],
    ['missing content anchors', 'blog/invalid.md', blogFixture + '\n[缺失锚点](#missing-heading)\n', /anchor "#missing-heading" does not exist/],
  ];

  for (const [label, relativePath, body, message] of cases) {
    await t.test(`rejects ${label}`, () => {
      const invalid = join(content, relativePath);
      writeFileSync(invalid, body, { flag: 'wx' });
      try {
        const result = build(workspace);
        assert.notEqual(result.status, 0, result.output);
        assert.match(result.output, message);
      } finally {
        rmSync(invalid);
      }
    });
  }

  await t.test('article layout rejects an independently supplied section', () => {
    const file = join(workspace, 'src/pages/audit-type-probe.astro');
    writeFileSync(file, [
      '---',
      "import type { CollectionEntry } from 'astro:content';",
      "import ArticleLayout from '../layouts/ArticleLayout.astro';",
      "declare const project: CollectionEntry<'projects'>;",
      '---',
      '<ArticleLayout entry={project} section="blog" label="test" headings={[]} />',
    ].join('\n'));
    try {
      const check = spawnSync(process.execPath, [join(root, 'node_modules/astro/bin/astro.mjs'), 'check'], {
        cwd: workspace,
        encoding: 'utf8',
        env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', NO_COLOR: '1' },
      });
      if (check.error) throw check.error;
      const diagnostics = check.stdout + check.stderr;
      assert.notEqual(check.status, 0, diagnostics);
      assert.match(diagnostics, /audit-type-probe\.astro[\s\S]*Property 'section' does not exist/);
    } finally {
      rmSync(file);
    }
  });
});
