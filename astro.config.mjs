import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import expressiveCode from 'astro-expressive-code';
import { defineConfig } from 'astro/config';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { contentLinks, rehypeSiteLinks } from './src/lib/content-links.mjs';
import { pagefind } from './src/lib/pagefind-build.mjs';
import { resolvePagesConfig } from './src/lib/pages-config.mjs';
import { rehypeScrollableMath, remarkReadingMinutes } from './src/lib/reading.ts';

const { site, base } = resolvePagesConfig(process.env);

export default defineConfig({
  output: 'static',
  site,
  base,
  trailingSlash: 'always',
  prerenderConflictBehavior: 'error',
  integrations: [
    expressiveCode(),
    mdx(),
    contentLinks(base),
    ...(site ? [sitemap({ filter: (url) => new URL(url).pathname !== `${base}search/` })] : []),
    pagefind(),
  ],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath, remarkReadingMinutes],
      rehypePlugins: [
        [rehypeKatex, { output: 'htmlAndMathml', trust: false }],
        rehypeScrollableMath,
        [rehypeSiteLinks, { base }],
      ],
    }),
  },
  image: { layout: 'constrained' },
  build: { format: 'directory' },
  vite: { plugins: [tailwindcss()] },
});
