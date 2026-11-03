import { defineConfig } from 'vitest/config';

// Tests run against the database in DATABASE_URL (the Neon dev branch), seeded by db:seed.
export default defineConfig({
  test: {
    setupFiles: ['./test/setup.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
