import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Relative base so the same build works on GitHub Pages, any sub-path, or a local preview.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        nearby: resolve(import.meta.dirname, 'nearby/index.html'),
        feed: resolve(import.meta.dirname, 'feed/index.html'),
      },
    },
  },
  test: { environment: 'jsdom' },
});
