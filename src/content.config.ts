import { existsSync } from 'node:fs';
import { defineCollection, reference, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { blogCategories, projectStatuses, researchKinds } from './data/content-options';

const text = z.string().trim().min(1);
const date = z.iso.date();
const httpUrl = z.url({ protocol: /^https?$/ });
const labels = z.array(text).transform((values) => [...new Set(values)]);

function contentFiles(collection: string) {
  return glob({
    base: `./src/content/${collection}`,
    pattern: '**/*.{md,mdx}',
    generateId: ({ entry, base }) => {
      const id = entry.replace(/\.mdx?$/, '');
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
        throw new Error(`Invalid content filename: ${collection}/${entry}. Use a flat lowercase kebab-case name.`);
      }
      const otherExtension = entry.endsWith('.mdx') ? 'md' : 'mdx';
      if (existsSync(new URL(`${id}.${otherExtension}`, base))) {
        throw new Error(`Duplicate content ID: ${collection}/${id} has both an .md and an .mdx file.`);
      }
      return id;
    },
  });
}

function commonFields({ image }: SchemaContext) {
  return {
    title: text,
    description: text,
    publishedAt: date,
    updatedAt: date.optional(),
    tags: labels.default([]),
    draft: z.boolean().default(false),
    cover: z.strictObject({ image: image(), alt: text }).optional(),
  };
}

function validDateOrder(data: { publishedAt: string; updatedAt?: string }) {
  return data.updatedAt === undefined || data.updatedAt >= data.publishedAt;
}

const dateOrderError = {
  path: ['updatedAt'],
  message: 'updatedAt must be on or after publishedAt',
};

const blog = defineCollection({
  loader: contentFiles('blog'),
  schema: (context) => z.strictObject({
    ...commonFields(context),
    category: z.enum(blogCategories),
  }).refine(validDateOrder, dateOrderError),
});

const research = defineCollection({
  loader: contentFiles('research'),
  schema: (context) => z.strictObject({
    ...commonFields(context),
    kind: z.enum(researchKinds),
    paper: z.strictObject({
      title: text.optional(),
      authors: labels.optional(),
      venue: text.optional(),
      doi: text.regex(/^10\.\d{4,9}\/\S+$/).optional(),
      sourceUrl: httpUrl.optional(),
    }).optional(),
    experiment: z.strictObject({
      datasets: labels.optional(),
      environment: text.optional(),
      metrics: z.array(z.strictObject({
        name: text,
        value: z.number(),
        unit: text.optional(),
      })).optional(),
    }).optional(),
    relatedExperiments: z.array(reference('research')).default([]),
    repositoryUrl: httpUrl.optional(),
  }).refine(validDateOrder, dateOrderError),
});

const projects = defineCollection({
  loader: contentFiles('projects'),
  schema: (context) => z.strictObject({
    ...commonFields(context),
    status: z.enum(projectStatuses),
    type: text,
    stack: labels,
    repositoryUrl: httpUrl.optional(),
    demoUrl: httpUrl.optional(),
    featured: z.boolean().default(false),
  }).refine(validDateOrder, dateOrderError),
});

export const collections = { blog, research, projects };
