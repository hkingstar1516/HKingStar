import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { CATEGORIES } from './data/profile';

const metric = z.object({
  value: z.string(),
  label: z.string(),
  note: z.string().optional(),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    codename: z.string().optional(),
    summary: z.string(),
    category: z.enum(CATEGORIES),
    tags: z.array(z.enum(CATEGORIES)).default([]),
    status: z.enum(['ci', 'measured', 'published', 'built', 'core', 'design']),
    context: z.enum(['Capgemini', 'Independent']),
    client: z.string().optional(),
    role: z.string().optional(),
    period: z.string().optional(),
    order: z.number(),
    featured: z.boolean().default(false),
    stack: z.array(z.string()),
    metrics: z.array(metric).default([]),
    problem: z.string(),
    constraints: z.array(z.string()).default([]),
    built: z.array(z.string()),
    flow: z
      .object({
        caption: z.string(),
        steps: z.array(z.object({ step: z.string(), detail: z.string() })),
      })
      .optional(),
    layers: z
      .object({
        caption: z.string(),
        bands: z.array(z.object({ name: z.string(), note: z.string(), items: z.array(z.string()) })),
      })
      .optional(),
    decisions: z.array(z.object({ title: z.string(), body: z.string() })).default([]),
    boundary: z.string().optional(),
    next: z.string().optional(),
    // The project in everyday words: who it helps, the situation, what went wrong, how it works.
    story: z
      .object({
        who: z.string(),
        situation: z.string(),
        problem: z.string(),
        how: z.array(z.string()),
        example: z.string().optional(),
        result: z.string(),
      })
      .optional(),
  }),
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/research' }),
  schema: z.object({
    title: z.string(),
    kind: z.enum(['Paper', 'R&D']),
    venue: z.string().optional(),
    year: z.string().optional(),
    summary: z.string(),
    points: z.array(z.string()).default([]),
    stack: z.array(z.string()).default([]),
    related: z.string().optional(),
    link: z.string().url().optional(),
    order: z.number(),
  }),
});

export const collections = { projects, research };
