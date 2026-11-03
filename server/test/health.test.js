import { describe, expect, it } from 'vitest';
import { api, expectError } from './helpers.js';

describe('GET /api/health', () => {
  it('reports the server and the database as ok', async () => {
    const res = await api().get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });
});

describe('unknown API routes', () => {
  it('return 404 in the standard error shape', async () => {
    const res = await api().get('/api/nope');
    const error = expectError(res, 404, 'NOT_FOUND');
    expect(error.message).toBeTypeOf('string');
  });
});

describe('security headers (helmet)', () => {
  it('are set on API responses', async () => {
    const res = await api().get('/api/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
