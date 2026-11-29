import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import studioLocalIntegration from './scripts/studio-integration.mjs';

export default defineConfig({
  site: process.env.ASTRO_SITE || process.env.CF_PAGES_URL || 'https://pzhang15.github.io',
  base: process.env.ASTRO_BASE || undefined,
  integrations: [
    mdx(),
    sitemap({ filter: (page) => !page.includes('/studio') }),
    studioLocalIntegration(),
  ],
  markdown: {
    shikiConfig: {
      themes: {
        light: 'github-light-default',
        dark: 'github-dark-default',
      },
    },
  },
});
