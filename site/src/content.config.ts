import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const collections = {
  docs: defineCollection({
    loader: glob({ base: 'src/content/docs', pattern: '*.md' }),
    schema: z.object({ title: z.string(), description: z.string(), order: z.number() }),
  }),
  /** Written for the repository and tested there; the site renders the same file. */
  contract: defineCollection({ loader: glob({ base: '../docs', pattern: 'json-output.md' }) }),
};
