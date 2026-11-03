import { describe, expect, it } from 'vitest';
import { api, expectError } from './helpers.js';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];

describe('GET /api/matches/:id', () => {
  it('match 1 (original data) returns 1 participant per team with full builds', async () => {
    const res = await api().get('/api/matches/1').expect(200);

    expect(res.body).toMatchObject({
      matchId: 1,
      date: '2026-01-15T20:30:00',
      durationSec: 1850,
      mode: { name: 'Ranqueada Solo/Duo', map: 'Fenda do Invocador' },
      winner: 'VERMELHO',
      totals: { AZUL: { kills: 8, gold: 14500 }, VERMELHO: { kills: 5, gold: 12000 } },
    });
    expect(res.body.teams.AZUL).toHaveLength(1);
    expect(res.body.teams.VERMELHO).toHaveLength(1);

    expect(res.body.teams.AZUL[0]).toEqual({
      participationId: 1,
      role: 'MID',
      player: { id: 1, nickname: 'Faker' },
      champion: { id: 1, name: 'Ahri' },
      finalLevel: 18,
      kills: 8,
      deaths: 2,
      assists: 10,
      gold: 14500,
      damage: 22000,
      items: ['Manto de Rabadon', 'Cajado do Arcanjo'],
      spells: ['Flash', 'Ignite'],
      runePage: {
        name: 'Build Mid Poke',
        primaryPath: 'Feiticaria',
        secondaryPath: 'Inspiracao',
        runes: ['Electrocute', 'Cometa Arcano', 'Invocar Aery', 'Vidro Gelado'],
      },
    });
    expect(res.body.teams.VERMELHO[0]).toMatchObject({
      participationId: 2,
      player: { id: 2, nickname: 'Caps' },
      champion: { id: 8, name: 'Zed' },
      items: ['Lamina Infinita', 'Botas da Mobilidade'],
      spells: ['Flash', 'Teleport'],
      runePage: {
        name: 'Build Assassino AP',
        primaryPath: 'Dominacao',
        secondaryPath: 'Feiticaria',
        runes: ['Electrocute', 'Cometa Arcano', 'Colheita Sombria', 'Vidro Gelado'],
      },
    });
  });

  it('a seeded match has 5 per team in role order, with consistent totals', async () => {
    const res = await api().get('/api/matches/11').expect(200);
    for (const team of ['AZUL', 'VERMELHO']) {
      const players = res.body.teams[team];
      expect(players.map((p) => p.role)).toEqual(ROLES);
      const kills = players.reduce((sum, p) => sum + p.kills, 0);
      const gold = players.reduce((sum, p) => sum + p.gold, 0);
      expect(res.body.totals[team]).toEqual({ kills, gold });
      for (const p of players) {
        expect(p.items.length).toBeGreaterThanOrEqual(3);
        expect(p.items.length).toBeLessThanOrEqual(6);
        expect(p.spells).toHaveLength(2);
        expect(p.runePage.runes.length).toBeGreaterThan(0);
      }
      expect(players.find((p) => p.role === 'JUNGLE').spells).toContain('Smite');
    }
    // Kills of one team are deaths of the other.
    const deaths = res.body.teams.VERMELHO.reduce((sum, p) => sum + p.deaths, 0);
    expect(res.body.totals.AZUL.kills).toBe(deaths);
  });

  it('returns 404 for a match that does not exist', async () => {
    const res = await api().get('/api/matches/999999');
    const error = expectError(res, 404, 'NOT_FOUND');
    expect(error.message).toBe('Partida não encontrada.');
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999'])('returns 400 for id %s', async (id) => {
    const res = await api().get(`/api/matches/${id}`);
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details[0].path).toBe('id');
  });
});

describe('GET /api/matches/recent', () => {
  it('returns the 4 latest matches by default, newest first', async () => {
    const res = await api().get('/api/matches/recent').expect(200);
    expect(res.body).toHaveLength(4);
    const dates = res.body.map((m) => m.date);
    expect([...dates].sort().reverse()).toEqual(dates);

    const latest = await api().get('/api/matches').query({ pageSize: 1 }).expect(200);
    expect(res.body[0].matchId).toBe(latest.body.rows[0].matchId);
  });

  it('sides carry team totals and the highest-KDA player of each team', async () => {
    const res = await api().get('/api/matches/recent').query({ limit: 2 }).expect(200);
    expect(res.body).toHaveLength(2);
    for (const match of res.body) {
      expect(Object.keys(match).sort()).toEqual(
        ['date', 'durationSec', 'matchId', 'mode', 'sides', 'winner'].sort(),
      );
      const detail = await api().get(`/api/matches/${match.matchId}`).expect(200);
      for (const team of ['AZUL', 'VERMELHO']) {
        const side = match.sides[team];
        expect({ kills: side.kills, gold: side.gold }).toEqual(detail.body.totals[team]);

        const kdaOf = (p) => (p.kills + p.assists) / Math.max(p.deaths, 1);
        const best = Math.max(...detail.body.teams[team].map(kdaOf));
        const star = detail.body.teams[team].find((p) => p.player.nickname === side.star.nickname);
        expect(kdaOf(star)).toBe(best);
        expect(side.star).toEqual({
          nickname: star.player.nickname,
          champion: star.champion.name,
          kills: star.kills,
          deaths: star.deaths,
          assists: star.assists,
        });
      }
    }
  });

  it.each(['0', '21', 'x'])('returns 400 for limit=%s', async (limit) => {
    const res = await api().get('/api/matches/recent').query({ limit });
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details[0].path).toBe('limit');
  });
});
