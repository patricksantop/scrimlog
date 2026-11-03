import { describe, expect, it } from 'vitest';
import { api, searchTotal } from './helpers.js';

describe('GET /api/stats/highlights', () => {
  it('returns the three highlights', async () => {
    const res = await api().get('/api/stats/highlights').expect(200);
    expect(Object.keys(res.body).sort()).toEqual(['bestChampion', 'mostMatches', 'topKda']);
  });

  it('topKda is the best KDA among players with 5+ matches', async () => {
    const { body } = await api().get('/api/stats/highlights').expect(200);
    expect(body.topKda.matches).toBeGreaterThanOrEqual(5);

    const profile = await api().get(`/api/players/${body.topKda.player.id}`).expect(200);
    expect(body.topKda.kda).toBe(profile.body.summary.kda);
    expect(body.topKda.matches).toBe(profile.body.summary.matches);

    const players = await api().get('/api/players').expect(200);
    for (const p of players.body.filter((x) => x.matches >= 5)) {
      const other = await api().get(`/api/players/${p.id}`).expect(200);
      expect(other.body.summary.kda).toBeLessThanOrEqual(body.topKda.kda);
    }
  });

  it('bestChampion is the best win rate among champions with 10+ matches', async () => {
    const { body } = await api().get('/api/stats/highlights').expect(200);
    const { id } = body.bestChampion.champion;
    const matches = await searchTotal({ championId: id });
    const wins = await searchTotal({ championId: id, result: 'win' });
    expect(body.bestChampion.matches).toBe(matches);
    expect(matches).toBeGreaterThanOrEqual(10);
    expect(body.bestChampion.winRate).toBe(Math.round((wins / matches) * 100 * 10) / 10);
  });

  it('mostMatches is the most active player', async () => {
    const { body } = await api().get('/api/stats/highlights').expect(200);
    const players = await api().get('/api/players').expect(200);
    const most = players.body[0].matches;
    expect(body.mostMatches.matches).toBe(most);
    // Ties are possible; the highlight must be one of the players at the top.
    const tied = players.body.filter((p) => p.matches === most);
    expect(tied.map((p) => ({ id: p.id, nickname: p.nickname }))).toContainEqual(
      body.mostMatches.player,
    );
  });
});
