import { defineConfig } from 'vitest/config';

// Tests run against the MongoDB database scrimlog_test (same cluster as MONGODB_URI), loaded
// with matches 1-310 by: npm run db:migrate-from-postgres -- --db scrimlog_test --seed-only
// Files run one at a time: write tests add (and then delete) matches, which would change the
// totals that the read tests check if they ran concurrently.
export default defineConfig({
  test: {
    env: { MONGODB_DB: process.env.MONGODB_TEST_DB || 'scrimlog_test' },
    fileParallelism: false,
    setupFiles: ['./test/setup.js'],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
