// Records the JSON responses of every read endpoint into one file, so two versions of the
// server (PostgreSQL before the migration, MongoDB after it) can be compared byte for byte.
//
//   node server/scripts/api-snapshot.js <out.json>
//
// It runs the Express app in-process (no port), against the database configured in .env.
import { writeFileSync } from 'node:fs';
import request from 'supertest';
import { app } from '../src/app.js';

const out = process.argv[2];
if (!out) {
  console.error('usage: node server/scripts/api-snapshot.js <out.json>');
  process.exit(1);
}

const snapshot = {};
async function get(url) {
  const res = await request(app).get(url);
  snapshot[url] = { status: res.status, body: res.body };
  return res.body;
}

async function searchAllPages(params) {
  for (let page = 1; ; page++) {
    const qs = new URLSearchParams({ ...params, page, pageSize: 50 }).toString();
    const body = await get(`/api/matches?${qs}`);
    if (!body.rows || body.rows.length === 0 || page * 50 >= body.total) break;
  }
}

await get('/api/health');
const lookups = await get('/api/lookups');
await get('/api/stats/highlights');

await get('/api/players');
for (const q of ['a', 'A', 'pro', 'x', '%', '_', '\\', 'zzzz-not-there'])
  await get(`/api/players?q=${encodeURIComponent(q)}`);
for (const p of lookups.players) await get(`/api/players/${p.id}`);
await get('/api/players/999999');

for (const limit of [1, 4, 20]) await get(`/api/matches/recent?limit=${limit}`);

// Every page of the unfiltered search gives every match id.
await searchAllPages({});
const matchIds = new Set();
for (const [url, { body }] of Object.entries(snapshot))
  if (url.startsWith('/api/matches?')) for (const r of body.rows ?? []) matchIds.add(r.matchId);
for (const id of [...matchIds].sort((a, b) => a - b)) await get(`/api/matches/${id}`);
await get('/api/matches/999999');

// Filtered searches: each filter alone, then some combinations and edge cases.
for (const p of lookups.players) await searchAllPages({ playerId: p.id });
for (const c of lookups.champions) await get(`/api/matches?championId=${c.id}&pageSize=50`);
for (const m of lookups.modes) await get(`/api/matches?modeId=${m.id}&pageSize=50`);
for (const role of ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'])
  await get(`/api/matches?role=${role}&pageSize=50`);
for (const result of ['win', 'loss']) await get(`/api/matches?result=${result}&pageSize=50`);
await get('/api/matches?from=2026-01-01&pageSize=50');
await get('/api/matches?to=2025-12-31&pageSize=50');
await get('/api/matches?from=2025-06-01&to=2025-06-30&pageSize=50');
await get('/api/matches?from=2026-03-15&to=2026-03-15&pageSize=50');
await get('/api/matches?playerId=1&result=win&role=MID&pageSize=50');
await get('/api/matches?championId=1&modeId=1&result=loss&pageSize=50');
await get('/api/matches?playerId=3&from=2025-01-01&to=2026-12-31&pageSize=50');
await get('/api/matches?page=9999&pageSize=50');
await get('/api/matches?playerId=999999');
await get('/api/matches?championId=999999&modeId=999999');

writeFileSync(out, JSON.stringify(snapshot, null, 1));
console.error(`${Object.keys(snapshot).length} responses written to ${out}`);
process.exit(0);
