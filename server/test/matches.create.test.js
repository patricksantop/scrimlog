import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteMatch } from '../src/repositories/matchRepository.js';
import { api, expectError, postMatch, validMatch } from './helpers.js';

const created = [];
let names;

beforeAll(async () => {
  const { body } = await api().get('/api/lookups').expect(200);
  const byId = (rows, key = 'name') => new Map(rows.map((r) => [r.id, r[key]]));
  names = {
    players: byId(body.players, 'nickname'),
    champions: byId(body.champions),
    items: byId(body.items),
    spells: byId(body.spells),
    runePages: byId(body.runePages),
    modes: byId(body.modes),
  };
});

// Every match a test creates is deleted again, so the read tests keep seeing the seed data.
afterAll(async () => {
  for (const matchId of created) await deleteMatch(matchId);
});

async function createOk(payload) {
  const res = await postMatch(payload);
  if (res.status !== 201)
    throw new Error(`Expected 201, got ${res.status} ${JSON.stringify(res.body)}`);
  created.push(res.body.matchId);
  return res;
}

// Compares GET /api/matches/:id with what was sent, matching participants by player.
async function expectReadBack(payload, matchId) {
  const detail = (await api().get(`/api/matches/${matchId}`).expect(200)).body;

  expect(detail.matchId).toBe(matchId);
  expect(detail.date).toBe(payload.playedAt);
  expect(detail.durationSec).toBe(payload.durationSec);
  expect(detail.winner).toBe(payload.winner);
  expect(detail.mode.name).toBe(names.modes.get(payload.modeId));

  for (const team of ['AZUL', 'VERMELHO']) {
    const sent = payload.participants.filter((p) => p.team === team);
    const got = detail.teams[team];
    expect(got).toHaveLength(5);
    expect(got.map((g) => g.role)).toEqual(['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE']);
    for (const p of sent) {
      const g = got.find((x) => x.player.id === p.playerId);
      const label = `${team} ${names.players.get(p.playerId)}`;
      expect(g, label).toBeDefined();
      expect(g.role, label).toBe(p.role);
      expect(g.player.nickname, label).toBe(names.players.get(p.playerId));
      expect(g.champion, label).toEqual({
        id: p.championId,
        name: names.champions.get(p.championId),
      });
      for (const key of ['kills', 'deaths', 'assists', 'gold', 'damage', 'finalLevel']) {
        expect(g[key], `${label} ${key}`).toBe(p[key]);
      }
      // Items have no slot in the schema, so compare as sets; spells keep slot order.
      expect([...g.items].sort(), `${label} items`).toEqual(
        p.itemIds.map((id) => names.items.get(id)).sort(),
      );
      expect(g.spells, `${label} spells`).toEqual(p.spellIds.map((id) => names.spells.get(id)));
      expect(g.runePage.name, `${label} rune page`).toBe(names.runePages.get(p.runePageId));
    }
    const kills = sent.reduce((sum, p) => sum + p.kills, 0);
    const gold = sent.reduce((sum, p) => sum + p.gold, 0);
    expect(detail.totals[team]).toEqual({ kills, gold });
  }
}

// Posts the payload and returns the 400 details.
async function rejected(payload) {
  const res = await postMatch(payload);
  return expectError(res, 400, 'VALIDATION_ERROR').details;
}

describe('POST /api/matches with a valid payload', () => {
  it('returns 201, the new id and a Location header', async () => {
    const res = await createOk(validMatch());
    expect(res.body).toEqual({ matchId: expect.any(Number) });
    expect(res.headers.location).toBe(`/api/matches/${res.body.matchId}`);
  });

  it('reads back identically through GET /api/matches/:id', async () => {
    const payload = validMatch();
    const { body } = await createOk(payload);
    await expectReadBack(payload, body.matchId);
  });

  it('keeps every build with its own player when participants arrive in any order', async () => {
    const payload = validMatch();
    // Give every participant a different build, then send them shuffled, VERMELHO first.
    const builds = [[1], [2, 3], [4, 5, 6], [7], [8, 9], [10], [1, 2], [3, 4, 5, 6, 7], [], [8]];
    payload.participants.forEach((p, i) => {
      p.itemIds = builds[i];
    });
    payload.participants[0].spellIds = [3, 1]; // slot order differs from the others
    payload.participants = [9, 3, 5, 0, 7, 2, 8, 4, 6, 1].map((i) => payload.participants[i]);

    const { body } = await createOk(payload);
    await expectReadBack(payload, body.matchId);
  });

  it('accepts a time without seconds and stores it with :00', async () => {
    const payload = { ...validMatch(), playedAt: '2026-11-01T18:05' };
    const { body } = await createOk(payload);
    const detail = await api().get(`/api/matches/${body.matchId}`).expect(200);
    expect(detail.body.date).toBe('2026-11-01T18:05:00');
  });

  it('allows a participant with no items (0-6 items)', async () => {
    const payload = validMatch();
    payload.participants[4].itemIds = [];
    await createOk(payload);
  });
});

describe('POST /api/matches rules (400 with the right path)', () => {
  it('R1: ids that do not exist', async () => {
    const payload = validMatch();
    payload.modeId = 999;
    payload.participants[3].playerId = 9999;
    payload.participants[4].championId = 9999;
    payload.participants[0].itemIds[1] = 9999;
    payload.participants[2].spellIds[1] = 9999;
    payload.participants[9].runePageId = 9999;
    expect(await rejected(payload)).toEqual([
      { path: 'modeId', message: 'Modo de jogo não encontrado.' },
      { path: 'participants.0.itemIds.1', message: 'Item não encontrado.' },
      { path: 'participants.2.spellIds.1', message: 'Feitiço não encontrado.' },
      { path: 'participants.3.playerId', message: 'Jogador não encontrado.' },
      { path: 'participants.4.championId', message: 'Campeão não encontrado.' },
      { path: 'participants.9.runePageId', message: 'Página de runas não encontrada.' },
    ]);
  });

  it('R2: playedAt in the future', async () => {
    const payload = { ...validMatch(), playedAt: '2099-01-01T20:00:00' };
    expect(await rejected(payload)).toEqual([
      { path: 'playedAt', message: 'A data da partida não pode estar no futuro.' },
    ]);
  });

  it.each([299, 5401, 1800.5])('R3: durationSec %s', async (durationSec) => {
    expect(await rejected({ ...validMatch(), durationSec })).toEqual([
      { path: 'durationSec', message: 'Duração deve estar entre 5:00 e 90:00.' },
    ]);
  });

  it.each(['EMPATE', undefined])('R4: winner %s', async (winner) => {
    expect(await rejected({ ...validMatch(), winner })).toEqual([
      { path: 'winner', message: 'Escolha a equipe vencedora.' },
    ]);
  });

  it('R5: a team with 4 players', async () => {
    const payload = validMatch();
    payload.participants.pop(); // VERMELHO SUPORTE, who had 2 deaths
    payload.participants[2].kills -= 2; // keep R10 satisfied: AZUL 11 kills, VERMELHO 11 deaths
    expect(await rejected(payload)).toEqual([
      { path: 'participants', message: 'Cada equipe precisa de 5 jogadores.' },
    ]);
  });

  it('R5: 6 players on one team and 4 on the other', async () => {
    const payload = validMatch();
    payload.participants[9].team = 'AZUL';
    const details = await rejected(payload);
    expect(details).toContainEqual({
      path: 'participants',
      message: 'Cada equipe precisa de 5 jogadores.',
    });
  });

  it('R6: a role taken twice in a team', async () => {
    const payload = validMatch();
    payload.participants[1].role = 'TOP';
    expect(await rejected(payload)).toEqual([
      { path: 'participants.1.role', message: 'TOP já está preenchida no Time Azul.' },
    ]);
  });

  it('R7: a player on both teams', async () => {
    const payload = validMatch();
    payload.participants[7].playerId = payload.participants[2].playerId;
    const nickname = names.players.get(payload.participants[2].playerId);
    expect(await rejected(payload)).toEqual([
      {
        path: 'participants.7.playerId',
        message: `${nickname} já está no Time Azul. Cada jogador só pode aparecer uma vez por partida.`,
      },
    ]);
  });

  it('R8: a champion picked twice', async () => {
    const payload = validMatch();
    payload.participants[6].championId = payload.participants[0].championId;
    const champion = names.champions.get(payload.participants[0].championId);
    expect(await rejected(payload)).toEqual([
      { path: 'participants.6.championId', message: `${champion} já foi escolhido nesta partida.` },
    ]);
  });

  it('R8: One For All allows the same champion on opposite teams', async () => {
    const payload = { ...validMatch(), modeId: 10 };
    payload.participants[5].championId = payload.participants[0].championId;
    await createOk(payload);
  });

  it('R8: One For All still rejects the same champion twice in one team', async () => {
    const payload = { ...validMatch(), modeId: 10 };
    payload.participants[1].championId = payload.participants[0].championId;
    const details = await rejected(payload);
    expect(details.map((d) => d.path)).toEqual(['participants.1.championId']);
  });

  it.each([
    ['kills', -1],
    ['deaths', 2.5],
    ['assists', '3'],
    ['gold', -100],
    ['damage', null],
    ['finalLevel', 0],
    ['finalLevel', 19],
  ])('R9: %s = %o', async (key, value) => {
    const payload = validMatch();
    payload.participants[0][key] = value;
    expect(await rejected(payload)).toEqual([
      { path: `participants.0.${key}`, message: 'Valor inválido.' },
    ]);
  });

  it('R10: a team with more kills than the enemy deaths', async () => {
    const payload = validMatch();
    payload.participants[0].kills += 1; // AZUL 14 kills vs VERMELHO 13 deaths
    expect(await rejected(payload)).toEqual([
      { path: 'teams.AZUL.kills', message: 'Abates do Time Azul excedem as mortes do adversário.' },
    ]);
  });

  it.each([
    ['7 items', [1, 2, 3, 4, 5, 6, 7]],
    ['a repeated item', [1, 1]],
  ])('R11: %s', async (_, itemIds) => {
    const payload = validMatch();
    payload.participants[2].itemIds = itemIds;
    expect(await rejected(payload)).toEqual([
      { path: 'participants.2.itemIds', message: 'Máximo de 6 itens, sem repetição.' },
    ]);
  });

  it.each([
    ['one spell', [1]],
    ['three spells', [1, 4, 6]],
    ['the same spell twice', [4, 4]],
  ])('R12: %s', async (_, spellIds) => {
    const payload = validMatch();
    payload.participants[3].spellIds = spellIds;
    expect(await rejected(payload)).toEqual([
      { path: 'participants.3.spellIds', message: 'Escolha 2 feitiços diferentes.' },
    ]);
  });

  it('R13: no rune page', async () => {
    const payload = validMatch();
    delete payload.participants[8].runePageId;
    expect(await rejected(payload)).toEqual([
      { path: 'participants.8.runePageId', message: 'Escolha uma página de runas.' },
    ]);
  });

  it('reports every broken rule at once', async () => {
    const payload = validMatch();
    payload.participants[1].role = 'TOP';
    payload.participants[0].kills += 1;
    const paths = (await rejected(payload)).map((d) => d.path);
    expect(paths).toEqual(['participants.1.role', 'teams.AZUL.kills']);
  });

  it('rejects a body that is not JSON', async () => {
    const res = await api()
      .post('/api/matches')
      .set('X-Forwarded-For', '192.0.2.200')
      .set('Content-Type', 'application/json')
      .send('{"modeId": ');
    expectError(res, 400, 'VALIDATION_ERROR');
  });
});

describe('POST /api/matches rate limit', () => {
  it('allows 20 requests per 10 minutes per IP, then answers 429', async () => {
    const ip = '203.0.113.77';
    for (let i = 0; i < 20; i++) {
      const res = await postMatch({}, ip);
      expect(res.status).toBe(400);
    }
    const limited = await postMatch({}, ip);
    expectError(limited, 429, 'RATE_LIMITED');

    // Another client is not affected.
    const other = await postMatch({}, '203.0.113.78');
    expect(other.status).toBe(400);
  });
});
