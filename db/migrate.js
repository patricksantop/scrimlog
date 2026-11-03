// npm run db:migrate: applies schema.sql, then reference-data.sql. Both files are idempotent.
import '../server/src/loadEnv.js';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dbDir = path.dirname(fileURLToPath(import.meta.url));
const files = ['schema.sql', 'reference-data.sql'];

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: true });
try {
  await client.connect();
  for (const file of files) {
    await client.query(readFileSync(path.join(dbDir, file), 'utf8'));
    console.log(`Applied ${file}`);
  }
} catch (err) {
  console.error('Migration failed:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
