import * as healthRepository from '../repositories/healthRepository.js';

export async function checkHealth() {
  try {
    await healthRepository.ping();
    return { status: 'ok', db: 'ok' };
  } catch (err) {
    console.error('Health check: database unreachable', err.code || err.message);
    return { status: 'error', db: 'error' };
  }
}
