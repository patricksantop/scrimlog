import * as healthRepository from '../repositories/healthRepository.js';

export async function checkHealth() {
  try {
    await healthRepository.ping();
    return { status: 'ok', db: 'ok' };
  } catch (err) {
    // The host is logged too (never the password): "ENOTFOUND base" points at a malformed
    // DATABASE_URL, a Neon host at the database itself.
    console.error(
      'Health check: database unreachable',
      err.code || err.message,
      err.hostname ? `(host: ${err.hostname})` : '',
    );
    return { status: 'error', db: 'error' };
  }
}
