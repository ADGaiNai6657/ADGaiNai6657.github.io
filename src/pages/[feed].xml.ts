import rss from '@astrojs/rss';
import type { APIRoute, GetStaticPaths } from 'astro';
import { defaultLocale, messages } from '../i18n/messages';
import { entryPath, getPublicEntries } from '../lib/content';
import { sitePath } from '../lib/urls';

export const getStaticPaths = (() => import.meta.env.SITE ? [{ params: { feed: 'rss' } }] : []) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('RSS requires a configured Pages origin.');
  const entries = await getPublicEntries('blog');

  return rss({
    title: `${messages.pages.blog.title} | ${messages.siteName}`,
    description: messages.pages.blog.description,
    site: new URL(sitePath('/'), site),
    customData: `<language>${defaultLocale}</language>`,
    items: entries.map((entry) => ({
      title: entry.data.title,
      description: entry.data.description,
      pubDate: new Date(`${entry.data.publishedAt}T00:00:00Z`),
      link: new URL(entryPath(entry), site).href,
    })),
  });
};
