import * as healthRepository from '../repositories/healthRepository.js';

export async function checkHealth() {
  try {
    await healthRepository.ping();
    return { status: 'ok', db: 'ok' };
  } catch (err) {
    // Only the error name and message are logged, never the connection string. A
    // MongoServerSelectionError usually means the Atlas IP access list blocks this server.
    console.error('Health check: database unreachable', err.name, err.message);
    return { status: 'error', db: 'error' };
  }
}
