import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { SOURCES } from './lib/routes';
import { SOURCE_DIR } from '../source.mjs';

// The site's text is the Open Model Kit repository's own markdown, read at
// build time from a checkout of it (see source.mjs). Nothing is copied here.
const docs = defineCollection({
  loader: glob({
    base: SOURCE_DIR,
    pattern: SOURCES,
    generateId: ({ entry }) => entry,
  }),
});

export const collections = { docs };
