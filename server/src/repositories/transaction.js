import { pool } from '../db/pool.js';

// Runs fn(client) inside BEGIN/COMMIT on one pooled client. Any error rolls back and is
// rethrown; the client is always released (SPEC 7.2).
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
