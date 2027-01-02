import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// The production domain is provided per derived site via SITE_URL.
// The skeleton default is a neutral placeholder and must never ship as-is.
const site = process.env.SITE_URL ?? 'https://example-travel-site.com';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
