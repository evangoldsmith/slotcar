// Vite and Vitest config. The game is a static site; unit tests run in Node
// and only cover `src/sim/` and geometry, so they need no browser.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // three.js alone is ~600 kB unminified; one chunk is fine for M0.
    chunkSizeWarningLimit: 1000,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
