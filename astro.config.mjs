// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://openmodelkit.org',
  output: 'static',
  // Pages are written as /spec.html, /docs/cli.html: Cloudflare's
  // auto-trailing-slash serves them at /spec and /docs/cli.
  trailingSlash: 'never',
  build: { format: 'file', assets: '_astro' },
  devToolbar: { enabled: false },
  vite: { build: { sourcemap: false } },
});
