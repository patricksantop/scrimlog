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

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
const SPELLS_BY_ROLE = { TOP: [1, 3], JUNGLE: [1, 9], MID: [1, 2], ADC: [1, 4], SUPORTE: [1, 6] };
const RUNE_PAGE_BY_ROLE = { TOP: 8, JUNGLE: 6, MID: 4, ADC: 3, SUPORTE: 7 };
const ITEMS_BY_ROLE = {
  TOP: [5, 3, 6],
  JUNGLE: [4, 3, 6, 5],
  MID: [9, 2, 6],
  ADC: [1, 8, 6, 5, 3],
  SUPORTE: [7, 10],
};
// AZUL kills 13 <= VERMELHO deaths 13; VERMELHO kills 12 <= AZUL deaths 12 (R10).
const STATS = {
  AZUL: { kills: [3, 1, 5, 4, 0], deaths: [2, 3, 1, 2, 4] },
  VERMELHO: { kills: [2, 4, 3, 2, 1], deaths: [3, 2, 4, 2, 2] },
};

// A payload that passes every rule: players 11-20, champions 11-20, one per role per team.
// Participants are ordered AZUL TOP..SUPORTE (indexes 0-4), then VERMELHO (5-9).
export function validMatch() {
  const participants = [];
  ['AZUL', 'VERMELHO'].forEach((team, t) => {
    ROLES.forEach((role, r) => {
      participants.push({
        team,
        role,
        playerId: 11 + t * 5 + r,
        championId: 11 + t * 5 + r,
        kills: STATS[team].kills[r],
        deaths: STATS[team].deaths[r],
        assists: 5 + r,
        gold: 9000 + r * 700,
        damage: 12000 + r * 1500,
        finalLevel: 14 + r,
        itemIds: [...ITEMS_BY_ROLE[role]],
        spellIds: [...SPELLS_BY_ROLE[role]],
        runePageId: RUNE_PAGE_BY_ROLE[role],
      });
    });
  });
  return {
    modeId: 6,
    playedAt: '2026-11-02T20:30:00',
    durationSec: 1935,
    winner: 'AZUL',
    participants,
  };
}

// Each call comes from a different client IP (via X-Forwarded-For, trusted for one proxy),
// so tests never share a rate-limit bucket unless they pass the same ip.
let fakeIp = 0;
export function postMatch(payload, ip = `198.51.100.${(fakeIp++ % 250) + 1}`) {
  return api().post('/api/matches').set('X-Forwarded-For', ip).send(payload);
}
