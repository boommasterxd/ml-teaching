import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    projects: [
      ...['tooling', 'cache', 'dependabot'].map((name) => ({
        extends: true as const,
        test: {
          name,
          include: [`test/unit/${name}/**/*.test.{ts,tsx,mjs}`],
          environment: 'node',
        },
      })),
      {
        extends: true,
        test: {
          name: 'learning',
          include: ['test/unit/learning/**/*.test.{ts,tsx,mjs}'],
          environment: 'jsdom',
          setupFiles: ['./test/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'training',
          include: ['test/unit/training/**/*.test.{ts,tsx,mjs}'],
          environment: 'jsdom',
          setupFiles: ['./test/setup.ts'],
        },
      },
    ],
  },
});
