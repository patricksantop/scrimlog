import { describe, expect, it, vi } from 'vitest';
import * as matchRepository from '../src/repositories/matchRepository.js';
import { ALL_PARTICIPATIONS, api, postMatch, searchTotal, validMatch } from './helpers.js';

// Make the LAST insert of the transaction (the batched rune pages) fail inside PostgreSQL:
// one of its rows is sent with a rune page id that does not exist, so the database raises a
// real foreign-key violation (23503) after PARTIDA, the 10 PARTICIPACAO rows, the items and the
// spells were already inserted in the same transaction. The other inserts run unchanged and
// are only recorded, so the test can check the order of the statements.
vi.mock('../src/repositories/matchRepository.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    insertMatch: vi.fn(actual.insertMatch),
    insertParticipations: vi.fn(actual.insertParticipations),
    insertItems: vi.fn(actual.insertItems),
    insertSpells: vi.fn(actual.insertSpells),
    insertRunePages: vi.fn((client, rows) => {
      const broken = rows.map((r, i) => (i === rows.length - 1 ? { ...r, runePageId: 999999 } : r));
      return actual.insertRunePages(client, broken);
    }),
  };
});

const INSERTS = [
  'insertMatch',
  'insertParticipations',
  'insertItems',
  'insertSpells',
  'insertRunePages',
];

describe('POST /api/matches when the last insert fails', () => {
  it('rolls everything back and leaves no rows behind', async () => {
    const payload = { ...validMatch(), playedAt: '2026-11-02T21:45:00' };
    const before = await searchTotal();

    const res = await postMatch(payload);

    // 23503 from PostgreSQL is mapped to a 400 (SPEC 7.2).
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    // Each of the 5 statements ran once, in order, and the failing one was the last.
    for (const name of INSERTS) expect(matchRepository[name]).toHaveBeenCalledTimes(1);
    const order = INSERTS.map((name) => matchRepository[name].mock.invocationCallOrder[0]);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(matchRepository.insertParticipations.mock.calls[0][2]).toHaveLength(10);
    expect(matchRepository.insertRunePages.mock.calls[0][1]).toHaveLength(10);

    // No participations were kept...
    expect(await searchTotal()).toBe(before);
    expect(before).toBe(ALL_PARTICIPATIONS);
    expect(await searchTotal({ from: '2026-11-02', to: '2026-11-02' })).toBe(0);
    // ...and no PARTIDA row either: it would be the newest match.
    const recent = await api().get('/api/matches/recent').query({ limit: 1 }).expect(200);
    expect(recent.body[0].date).not.toBe(payload.playedAt);
  });

  it('released the client: the pool still serves more requests than it has connections', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => api().get('/api/health')));
    for (const res of results) expect(res.status).toBe(200);
  });
});
