import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [tailwindcss(), react()],
  // Root-relative, not relative ('./'): a relative base resolves asset URLs
  // against the current path segment, which breaks the moment a deep route
  // like /dashboard/:id is opened directly or refreshed and a static host's
  // SPA fallback serves index.html at that URL — the browser then looks for
  // assets under /dashboard/ instead of the real asset directory.
  base: '/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        form: resolve(root, 'form.html'),
      },
    },
  },
});
