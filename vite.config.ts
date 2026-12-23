import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths, so the build works at a domain root or under /snake-ai/.
  base: './',
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: ['src/**/*.ts'],
      // main.ts only wires the DOM together; the browser test covers it.
      exclude: ['src/main.ts'],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
