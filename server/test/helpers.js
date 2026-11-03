import request from 'supertest';
import { app } from '../src/app.js';

export const api = () => request(app);

// The seeded database: 10 original matches (2 players each) + 300 seeded 5v5 matches.
export const ALL_PARTICIPATIONS = 3020;

// Fetches every page of a search and returns { total, rows }.
export async function searchAll(params = {}) {
  const rows = [];
  let total;
  for (let page = 1; ; page++) {
    const res = await api()
      .get('/api/matches')
      .query({ ...params, page, pageSize: 50 })
      .expect(200);
    total = res.body.total;
    rows.push(...res.body.rows);
    if (rows.length >= total || res.body.rows.length === 0) break;
  }
  return { total, rows };
}

export async function searchTotal(params = {}) {
  const res = await api()
    .get('/api/matches')
    .query({ ...params, pageSize: 1 })
    .expect(200);
  return res.body.total;
}

// Asserts the standard error shape (SPEC 6.5) and returns its body.
export function expectError(res, status, code) {
  if (res.status !== status || res.body?.error?.code !== code) {
    throw new Error(`Expected ${status} ${code}, got ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.error;
}
