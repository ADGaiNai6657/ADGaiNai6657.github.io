import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';
import { defaultLocale, sectionPaths } from '../i18n/messages';
import { sitePath } from './urls';

const collectionPaths = {
  blog: 'blog',
  research: 'research',
  projects: 'project',
} as const satisfies Record<CollectionKey, keyof typeof sectionPaths>;

export function entrySection({ collection }: { collection: CollectionKey }) {
  return collectionPaths[collection];
}

type SortableEntry = { id: string; data: { publishedAt: string; draft: boolean } };

function publishedEntries<T extends SortableEntry>(entries: T[]): T[] {
  return entries.filter((entry) => !entry.data.draft).sort((a, b) =>
    b.data.publishedAt.localeCompare(a.data.publishedAt) || a.id.localeCompare(b.id, 'en'),
  );
}

export async function getPublicEntries<C extends 'blog' | 'projects'>(collection: C) {
  return publishedEntries(await getCollection(collection));
}

export async function getResearchEntries() {
  const entries = await getCollection('research');
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const experimentsByEntry = new Map<string, CollectionEntry<'research'>[]>();

  for (const entry of entries) {
    const experiments: CollectionEntry<'research'>[] = [];
    const relatedIds = new Set(entry.data.relatedExperiments.map(({ id }) => id));
    for (const id of relatedIds) {
      const experiment = byId.get(id);
      if (experiment?.data.kind !== 'experiment' || id === entry.id) {
        throw new Error(`Research entry "${entry.id}" has an invalid relatedExperiments reference: "${id}" must identify another experiment.`);
      }
      if (!experiment.data.draft) experiments.push(experiment);
    }
    experimentsByEntry.set(entry.id, experiments);
  }

  return { entries: publishedEntries(entries), experimentsByEntry };
}

const dateFormatter = new Intl.DateTimeFormat(defaultLocale, {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

export function formatContentDate(date: string): string {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
}

/** Compact ISO-like date for publication-index metadata columns: 2026.12.05 */
export function formatIndexDate(date: string): string {
  return date.replaceAll('-', '.');
}

export function entryPath(entry: { collection: CollectionKey; id: string }): string {
  return sitePath(`${sectionPaths[entrySection(entry)]}${entry.id}/`);
}

export function relatedBlogEntries(
  current: CollectionEntry<'blog'>,
  published: CollectionEntry<'blog'>[],
): CollectionEntry<'blog'>[] {
  const tags = new Set(current.data.tags);
  return published
    .filter(({ id }) => id !== current.id)
    .map((entry) => ({
      entry,
      commonTags: entry.data.tags.filter((tag) => tags.has(tag)).length,
      sameCategory: entry.data.category === current.data.category,
    }))
    .filter(({ commonTags, sameCategory }) => commonTags > 0 || sameCategory)
    .sort((a, b) => b.commonTags - a.commonTags || Number(b.sameCategory) - Number(a.sameCategory))
    .slice(0, 3)
    .map(({ entry }) => entry);
}
