import { describe, expect, it, vi } from 'vitest';
import * as matchRepository from '../src/repositories/matchRepository.js';
import { ALL_PARTICIPATIONS, api, postMatch, searchTotal, validMatch } from './helpers.js';

// Make MongoDB itself reject the write: the document reaches the database with an invalid
// value in its LAST participation (nivelFinal 99, outside the 1-18 range of the partidas
// $jsonSchema validator). Everything before it in the document is valid. Because the match
// and its 10 participations are a single document, the rejected insert must leave nothing
// behind: no match and no participation.
vi.mock('../src/repositories/matchRepository.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    reserveIds: vi.fn(actual.reserveIds),
    insertMatch: vi.fn((document) => {
      const participacoes = document.participacoes.map((p, i, all) =>
        i === all.length - 1 ? { ...p, nivelFinal: 99 } : p,
      );
      return actual.insertMatch({ ...document, participacoes });
    }),
  };
});

describe('POST /api/matches when MongoDB rejects the document', () => {
  it('stores nothing: the match and its participations are one atomic write', async () => {
    const payload = { ...validMatch(), playedAt: '2026-11-02T21:45:00' };
    const before = await searchTotal();

    const res = await postMatch(payload);

    // Document validation failure (code 121) is mapped to a 400 (SPEC 6.5).
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');

    // The ids were reserved, then the single insert ran once with all 10 participations.
    expect(matchRepository.reserveIds).toHaveBeenCalledTimes(1);
    expect(matchRepository.insertMatch).toHaveBeenCalledTimes(1);
    expect(matchRepository.insertMatch.mock.calls[0][0].participacoes).toHaveLength(10);

    // No participations were kept...
    expect(await searchTotal()).toBe(before);
    expect(before).toBe(ALL_PARTICIPATIONS);
    expect(await searchTotal({ from: '2026-11-02', to: '2026-11-02' })).toBe(0);
    // ...and no match either: it would be the newest one.
    const recent = await api().get('/api/matches/recent').query({ limit: 1 }).expect(200);
    expect(recent.body[0].date).not.toBe(payload.playedAt);
    const reservedId = (await matchRepository.reserveIds.mock.results[0].value).matchId;
    await api().get(`/api/matches/${reservedId}`).expect(404);
  });

  it('the shared client still serves more requests than its pool size', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => api().get('/api/health')));
    for (const res of results) expect(res.status).toBe(200);
  });
});
