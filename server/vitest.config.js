import { defineConfig } from 'vitest/config';

// Tests run against the database in DATABASE_URL (the Neon dev branch), seeded by db:seed.
// Files run one at a time: write tests add (and then delete) matches, which would change the
// totals that the read tests check if they ran concurrently.
export default defineConfig({
  test: {
    fileParallelism: false,
    setupFiles: ['./test/setup.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
