import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import pwa from './src/pwa/integration.mjs';

// Keep in sync with the default in src/site.ts; override with the SITE_URL env var.
const site = (process.env.SITE_URL || 'https://pythoncrunch.sahgaurav1194.workers.dev').replace(/\/+$/, '');

export default defineConfig({
  site,
  output: 'static',
  integrations: [react(), pwa()],
  vite: { envPrefix: ['PUBLIC_', 'SITE_URL', 'CF_ANALYTICS_TOKEN', 'KIT_FORM_ID'] },
});
