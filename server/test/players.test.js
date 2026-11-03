import { describe, expect, it } from 'vitest';
import { api, expectError, searchAll } from './helpers.js';

const round = (value, decimals) => Math.round(value * 10 ** decimals) / 10 ** decimals;

describe('GET /api/players', () => {
  it('lists every player with match stats, most active first', async () => {
    const res = await api().get('/api/players').expect(200);
    expect(res.body).toHaveLength(50);
    const matches = res.body.map((p) => p.matches);
    expect([...matches].sort((a, b) => b - a)).toEqual(matches);
    expect(Object.keys(res.body[0]).sort()).toEqual(
      ['id', 'lastPlayed', 'level', 'matches', 'nickname', 'winRate', 'wins'].sort(),
    );
  });

  it('searches nicknames case-insensitively by substring', async () => {
    const res = await api().get('/api/players').query({ q: 'FAK' }).expect(200);
    expect(res.body.map((p) => p.nickname)).toEqual(['Faker']);
  });

  it('treats LIKE wildcards in the search text literally', async () => {
    const percent = await api().get('/api/players').query({ q: '%' }).expect(200);
    const underscore = await api().get('/api/players').query({ q: '_' }).expect(200);
    expect(percent.body).toEqual([]);
    expect(underscore.body).toEqual([]);
  });

  it('agrees with the search endpoint on match and win counts', async () => {
    const res = await api().get('/api/players').query({ q: 'Faker' }).expect(200);
    const { total, rows } = await searchAll({ playerId: 1 });
    expect(res.body[0].matches).toBe(total);
    expect(res.body[0].wins).toBe(rows.filter((r) => r.result === 'win').length);
  });

  it('returns 400 for a search longer than 50 characters', async () => {
    const res = await api()
      .get('/api/players')
      .query({ q: 'x'.repeat(51) });
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details[0].path).toBe('q');
  });
});

describe('GET /api/players/:id', () => {
  it('returns identity, ranks and mastery from the original data', async () => {
    const res = await api().get('/api/players/1').expect(200);
    expect(res.body.player).toEqual({ id: 1, nickname: 'Faker', level: 412 });
    expect(res.body.ranks).toEqual([
      { mode: 'Ranqueada Solo/Duo', highestTier: 'DESAFIANTE', division: 'I', mmr: 3200, lp: 78 },
      { mode: 'Ranqueada Flex', highestTier: 'DESAFIANTE', division: 'I', mmr: 3050, lp: 45 },
    ]);
    expect(res.body.mastery.map((m) => [m.champion.name, m.level, m.points])).toEqual([
      ['Ahri', 7, 985000],
      ['Zed', 7, 720000],
      ['Yasuo', 6, 340000],
      ['Malphite', 5, 150000],
    ]);
    expect(res.body.mastery[0].lastPlayed).toBe('2026-05-18');
  });

  it('computes the summary from all of the player matches', async () => {
    const res = await api().get('/api/players/1').expect(200);
    const { rows } = await searchAll({ playerId: 1 });
    const sum = (key) => rows.reduce((total, r) => total + r[key], 0);
    const wins = rows.filter((r) => r.result === 'win').length;

    const roleCounts = {};
    for (const r of rows) roleCounts[r.role] = (roleCounts[r.role] ?? 0) + 1;
    const topCount = Math.max(...Object.values(roleCounts));

    expect(res.body.summary).toMatchObject({
      matches: rows.length,
      wins,
      winRate: round((wins / rows.length) * 100, 1),
      avgKills: round(sum('kills') / rows.length, 1),
      avgDeaths: round(sum('deaths') / rows.length, 1),
      avgAssists: round(sum('assists') / rows.length, 1),
      kda: round((sum('kills') + sum('assists')) / Math.max(sum('deaths'), 1), 2),
    });
    expect(res.body.summary.mainRole.count).toBe(topCount);
    expect(roleCounts[res.body.summary.mainRole.role]).toBe(topCount);
  });

  it('history holds the latest 20 matches, newest first', async () => {
    const res = await api().get('/api/players/1').expect(200);
    const { rows } = await searchAll({ playerId: 1 });
    expect(res.body.history).toHaveLength(Math.min(20, rows.length));
    expect(res.body.history.map((h) => h.matchId)).toEqual(rows.slice(0, 20).map((r) => r.matchId));
    expect(Object.keys(res.body.history[0]).sort()).toEqual(
      [
        'assists',
        'champion',
        'date',
        'deaths',
        'kills',
        'matchId',
        'mode',
        'result',
        'role',
        'team',
      ].sort(),
    );
  });

  it('seeded players have a Solo/Duo rank and 1 to 4 masteries', async () => {
    const res = await api().get('/api/players/11').expect(200);
    expect(res.body.ranks).toHaveLength(1);
    expect(res.body.ranks[0].mode).toBe('Ranqueada Solo/Duo');
    expect(res.body.mastery.length).toBeGreaterThanOrEqual(1);
    expect(res.body.mastery.length).toBeLessThanOrEqual(4);
    const points = res.body.mastery.map((m) => m.points);
    expect([...points].sort((a, b) => b - a)).toEqual(points);
  });

  it('returns 404 for a player that does not exist', async () => {
    const res = await api().get('/api/players/9999');
    const error = expectError(res, 404, 'NOT_FOUND');
    expect(error.message).toBe('Jogador não encontrado.');
  });

  it.each(['abc', '0', '-3'])('returns 400 for id %s', async (id) => {
    const res = await api().get(`/api/players/${id}`);
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details[0].path).toBe('id');
  });
});
