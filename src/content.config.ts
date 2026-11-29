import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const writing = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    lang: z.enum(['zh', 'en']),
    slugKey: z.string(),
    translationKey: z.string(),
    pillar: z.enum(['ai-research', 'product', 'second-order']),
    status: z.enum(['seedling', 'budding', 'evergreen']).default('evergreen'),
    featured: z.boolean().default(false),
    readingMinutes: z.number().default(8),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    coverImage: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    lang: z.enum(['zh', 'en']),
    pillar: z.enum(['ai-research', 'product', 'second-order']),
    publishedAt: z.coerce.date(),
    summary: z.string(),
  }),
});

export const collections = { writing, notes };
