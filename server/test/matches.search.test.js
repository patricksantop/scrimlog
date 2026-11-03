import { describe, expect, it } from 'vitest';
import { ALL_PARTICIPATIONS, api, expectError, searchAll, searchTotal } from './helpers.js';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
const day = (row) => row.date.slice(0, 10);

// Newest first, then participationId ascending (SPEC 6.1).
function expectSorted(rows) {
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]];
    const ordered = a.date > b.date || (a.date === b.date && a.participationId < b.participationId);
    expect(ordered, `rows ${i - 1} and ${i} out of order`).toBe(true);
  }
}

// Each single filter: a non-empty strict subset, every row matches, and all pages add up.
const SINGLE_FILTERS = [
  { params: { playerId: 1 }, matches: (r) => r.player.id === 1 },
  { params: { championId: 1 }, matches: (r) => r.champion.id === 1 },
  { params: { role: 'MID' }, matches: (r) => r.role === 'MID' },
  { params: { modeId: 6 }, matches: (r) => r.mode === 'Clash' },
  { params: { result: 'win' }, matches: (r) => r.result === 'win' },
  { params: { result: 'loss' }, matches: (r) => r.result === 'loss' },
  { params: { from: '2026-10-01' }, matches: (r) => day(r) >= '2026-10-01' },
  { params: { to: '2026-01-31' }, matches: (r) => day(r) <= '2026-01-31' },
];

describe('GET /api/matches without filters', () => {
  it('returns every participation, newest first, 20 per page', async () => {
    const res = await api().get('/api/matches').expect(200);
    expect(res.body.total).toBe(ALL_PARTICIPATIONS);
    expect(res.body.page).toBe(1);
    expect(res.body.pageSize).toBe(20);
    expect(res.body.rows).toHaveLength(20);
    expectSorted(res.body.rows);
  });

  it('returns rows in the documented shape', async () => {
    const res = await api().get('/api/matches').query({ pageSize: 1 }).expect(200);
    const [row] = res.body.rows;
    expect(Object.keys(row).sort()).toEqual(
      [
        'assists',
        'champion',
        'damage',
        'date',
        'deaths',
        'gold',
        'kills',
        'matchId',
        'mode',
        'participationId',
        'player',
        'result',
        'role',
        'team',
      ].sort(),
    );
    expect(Object.keys(row.player).sort()).toEqual(['id', 'nickname']);
    expect(Object.keys(row.champion).sort()).toEqual(['id', 'name']);
    expect(row.date).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    expect(['win', 'loss']).toContain(row.result);
  });

  it('paginates without overlap and keeps the total past the last page', async () => {
    const first = await api().get('/api/matches').query({ page: 1, pageSize: 10 }).expect(200);
    const second = await api().get('/api/matches').query({ page: 2, pageSize: 10 }).expect(200);
    expectSorted([...first.body.rows, ...second.body.rows]);
    const ids = new Set(first.body.rows.map((r) => r.participationId));
    expect(second.body.rows.some((r) => ids.has(r.participationId))).toBe(false);

    const past = await api().get('/api/matches').query({ page: 1000, pageSize: 50 }).expect(200);
    expect(past.body.rows).toEqual([]);
    expect(past.body.total).toBe(ALL_PARTICIPATIONS);
  });
});

describe('GET /api/matches with one filter', () => {
  it.each(SINGLE_FILTERS)('$params narrows correctly', async ({ params, matches }) => {
    const { total, rows } = await searchAll(params);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(ALL_PARTICIPATIONS);
    expect(rows).toHaveLength(total);
    expect(new Set(rows.map((r) => r.participationId)).size).toBe(total);
    for (const row of rows) expect(matches(row), JSON.stringify(row)).toBe(true);
    expectSorted(rows);
  });

  it('result: wins and losses partition all participations', async () => {
    const wins = await searchTotal({ result: 'win' });
    const losses = await searchTotal({ result: 'loss' });
    expect(wins + losses).toBe(ALL_PARTICIPATIONS);
  });

  it('role: the five roles partition all participations', async () => {
    const totals = await Promise.all(ROLES.map((role) => searchTotal({ role })));
    expect(totals.reduce((a, b) => a + b, 0)).toBe(ALL_PARTICIPATIONS);
  });

  it('modeId: the ten modes partition all participations', async () => {
    const totals = await Promise.all(
      Array.from({ length: 10 }, (_, i) => searchTotal({ modeId: i + 1 })),
    );
    expect(totals.reduce((a, b) => a + b, 0)).toBe(ALL_PARTICIPATIONS);
  });

  it('from/to: before a day plus from that day covers everything', async () => {
    const before = await searchTotal({ to: '2026-05-31' });
    const after = await searchTotal({ from: '2026-06-01' });
    expect(before + after).toBe(ALL_PARTICIPATIONS);
  });

  it('from/to are inclusive: a single day includes matches late that evening', async () => {
    const { rows } = await searchAll({ from: '2026-01-15', to: '2026-01-15' });
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(day(row)).toBe('2026-01-15');
    // Original match 1 was played on 2026-01-15 at 20:30.
    expect(rows.filter((r) => r.matchId === 1).map((r) => r.participationId)).toEqual([1, 2]);
  });

  it('playerId: total matches the player profile', async () => {
    const total = await searchTotal({ playerId: 1 });
    const profile = await api().get('/api/players/1').expect(200);
    expect(total).toBe(profile.body.summary.matches);
  });
});

describe('GET /api/matches with combined filters', () => {
  it('applies every filter at once', async () => {
    const params = {
      role: 'MID',
      result: 'win',
      modeId: 1,
      from: '2026-03-01',
      to: '2026-08-31',
    };
    const { total, rows } = await searchAll(params);
    expect(total).toBeGreaterThan(0);
    expect(rows).toHaveLength(total);
    for (const r of rows) {
      expect(r.role).toBe('MID');
      expect(r.result).toBe('win');
      expect(r.mode).toBe('Ranqueada Solo/Duo');
      expect(day(r) >= '2026-03-01' && day(r) <= '2026-08-31').toBe(true);
    }
    for (const single of [{ role: 'MID' }, { result: 'win' }, { modeId: 1 }]) {
      expect(total).toBeLessThan(await searchTotal(single));
    }
  });

  it('player + champion finds that pairing only', async () => {
    const { rows } = await searchAll({ playerId: 1, championId: 1 });
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.player).toEqual({ id: 1, nickname: 'Faker' });
      expect(r.champion).toEqual({ id: 1, name: 'Ahri' });
    }
    // Original participation 1: Faker on Ahri, MID, AZUL, lost match 1.
    expect(rows.find((r) => r.participationId === 1)).toMatchObject({
      matchId: 1,
      role: 'MID',
      team: 'AZUL',
      kills: 8,
      deaths: 2,
      assists: 10,
      result: 'loss',
    });
  });

  it('player + result splits the player into wins and losses', async () => {
    const all = await searchTotal({ playerId: 2 });
    const wins = await searchTotal({ playerId: 2, result: 'win' });
    const losses = await searchTotal({ playerId: 2, result: 'loss' });
    expect(wins + losses).toBe(all);
  });

  it('contradictory filters return an empty page, not an error', async () => {
    const res = await api()
      .get('/api/matches')
      .query({ from: '2026-12-01', to: '2026-12-31' })
      .expect(200);
    expect(res.body.total).toBe(0);
    expect(res.body.rows).toEqual([]);
  });
});

describe('GET /api/matches validation (400)', () => {
  it.each([
    [{ role: 'FOO' }, 'role'],
    [{ result: 'draw' }, 'result'],
    [{ pageSize: 51 }, 'pageSize'],
    [{ pageSize: 0 }, 'pageSize'],
    [{ page: 0 }, 'page'],
    [{ from: '2026-02-30' }, 'from'],
    [{ to: '15/01/2026' }, 'to'],
    [{ playerId: 'abc' }, 'playerId'],
    [{ championId: -1 }, 'championId'],
    [{ modeId: 1.5 }, 'modeId'],
    [{ from: '2026-05-01', to: '2026-04-01' }, 'from'],
  ])('%o is rejected at %s', async (params, path) => {
    const res = await api().get('/api/matches').query(params);
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details.map((d) => d.path)).toContain(path);
    for (const d of error.details) expect(d.message).toBeTypeOf('string');
  });

  it.each([
    [{ playerId: 9999 }, 'playerId', 'Jogador não encontrado.'],
    [{ championId: 9999 }, 'championId', 'Campeão não encontrado.'],
    [{ modeId: 99 }, 'modeId', 'Modo de jogo não encontrado.'],
  ])('unknown %o is a 400 at %s', async (params, path, message) => {
    const res = await api().get('/api/matches').query(params);
    const error = expectError(res, 400, 'VALIDATION_ERROR');
    expect(error.details).toEqual([{ path, message }]);
  });
});
