// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed into gh-pages/portfolio/ -> https://hkingstar1516.github.io/HKingStar/portfolio/
// When a custom domain is added, set SITE_URL to it and BASE_PATH to "/".
const site = process.env.SITE_URL || 'https://hkingstar1516.github.io';
const base = process.env.BASE_PATH || '/HKingStar/portfolio';

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  build: { format: 'directory' },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
