// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Cloudflare only allows same-origin external scripts.
  vite: { build: { assetsInlineLimit: 0 } },
  site: 'https://boneaadrian.dev',
});
