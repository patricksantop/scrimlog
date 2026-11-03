import * as matchRepository from '../repositories/matchRepository.js';
import * as lookupRepository from '../repositories/lookupRepository.js';
import { withTransaction } from '../repositories/transaction.js';
import { notFoundError, validationError } from '../errors.js';
import { resultOf } from './format.js';

const TEAMS = ['AZUL', 'VERMELHO'];
const TEAM_LABEL = { AZUL: 'Azul', VERMELHO: 'Vermelho' };
const ONE_FOR_ALL = 'One For All';

// SPEC 7.3: filter ids that do not exist are a 400, not an empty result.
async function assertFiltersExist(filters) {
  const exists = await lookupRepository.filterIdsExist(filters);
  const details = [];
  if (!exists.player) details.push({ path: 'playerId', message: 'Jogador não encontrado.' });
  if (!exists.champion) details.push({ path: 'championId', message: 'Campeão não encontrado.' });
  if (!exists.mode) details.push({ path: 'modeId', message: 'Modo de jogo não encontrado.' });
  if (details.length > 0) throw validationError(details);
}

export async function searchMatches(query) {
  const { page, pageSize, ...filters } = query;
  await assertFiltersExist(filters);

  const rows = await matchRepository.search({
    ...filters,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  // COUNT(*) OVER () is only available when the page has rows.
  const total = rows.length > 0 ? rows[0].total : await matchRepository.countSearch(filters);

  return {
    total,
    page,
    pageSize,
    rows: rows.map((r) => ({
      participationId: r.participationId,
      matchId: r.matchId,
      date: r.date,
      mode: r.mode,
      player: { id: r.playerId, nickname: r.nickname },
      champion: { id: r.championId, name: r.champion },
      role: r.role,
      team: r.team,
      kills: r.kills,
      deaths: r.deaths,
      assists: r.assists,
      gold: r.gold,
      damage: r.damage,
      result: resultOf(r.won),
    })),
  };
}

export async function getRecentMatches(limit) {
  const rows = await matchRepository.findRecent(limit);
  const matches = new Map();
  for (const r of rows) {
    if (!matches.has(r.matchId)) {
      matches.set(r.matchId, {
        matchId: r.matchId,
        date: r.date,
        durationSec: r.durationSec,
        mode: r.mode,
        winner: r.winner,
        sides: Object.fromEntries(TEAMS.map((t) => [t, { kills: 0, gold: 0, star: null }])),
      });
    }
    if (r.team) {
      matches.get(r.matchId).sides[r.team] = {
        kills: r.teamKills,
        gold: r.teamGold,
        star: {
          nickname: r.starNickname,
          champion: r.starChampion,
          kills: r.starKills,
          deaths: r.starDeaths,
          assists: r.starAssists,
        },
      };
    }
  }
  return [...matches.values()];
}

export async function getMatch(matchId) {
  const match = await matchRepository.findById(matchId);
  if (!match) throw notFoundError('Partida não encontrada.');
  const participants = await matchRepository.findParticipants(matchId);

  const teams = { AZUL: [], VERMELHO: [] };
  const totals = { AZUL: { kills: 0, gold: 0 }, VERMELHO: { kills: 0, gold: 0 } };
  for (const p of participants) {
    teams[p.team].push({
      participationId: p.participationId,
      role: p.role,
      player: { id: p.playerId, nickname: p.nickname },
      champion: { id: p.championId, name: p.champion },
      finalLevel: p.finalLevel,
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      gold: p.gold,
      damage: p.damage,
      items: p.items,
      spells: p.spells,
      runePage: p.runePage,
    });
    totals[p.team].kills += p.kills;
    totals[p.team].gold += p.gold;
  }

  return {
    matchId: match.matchId,
    date: match.date,
    durationSec: match.durationSec,
    mode: { name: match.modeName, map: match.modeMap },
    winner: match.winner,
    totals,
    teams,
  };
}

// ---------- POST /api/matches (SPEC 6.4, 7.1, 7.2) ----------

// R1: every referenced id exists. All reference tables are checked in a single query.
async function loadReferences(input) {
  const ps = input.participants;
  const unique = (values) => [...new Set(values)];
  const { modes, players, champions, items, spells, runePages } =
    await lookupRepository.findExistingReferences({
      modeIds: [input.modeId],
      playerIds: unique(ps.map((p) => p.playerId)),
      championIds: unique(ps.map((p) => p.championId)),
      itemIds: unique(ps.flatMap((p) => p.itemIds)),
      spellIds: unique(ps.flatMap((p) => p.spellIds)),
      runePageIds: unique(ps.map((p) => p.runePageId)),
    });
  const byId = (rows) => new Map(rows.map((r) => [r.id, r]));
  return {
    modes: byId(modes),
    players: byId(players),
    champions: byId(champions),
    items: byId(items),
    spells: byId(spells),
    runePages: byId(runePages),
  };
}

function checkReferences(input, refs) {
  const details = [];
  const missing = (path, message) => details.push({ path, message });
  if (!refs.modes.has(input.modeId)) missing('modeId', 'Modo de jogo não encontrado.');
  input.participants.forEach((p, i) => {
    const at = `participants.${i}`;
    if (!refs.players.has(p.playerId)) missing(`${at}.playerId`, 'Jogador não encontrado.');
    if (!refs.champions.has(p.championId)) missing(`${at}.championId`, 'Campeão não encontrado.');
    p.itemIds.forEach((itemId, j) => {
      if (!refs.items.has(itemId)) missing(`${at}.itemIds.${j}`, 'Item não encontrado.');
    });
    p.spellIds.forEach((spellId, j) => {
      if (!refs.spells.has(spellId)) missing(`${at}.spellIds.${j}`, 'Feitiço não encontrado.');
    });
    if (!refs.runePages.has(p.runePageId)) {
      missing(`${at}.runePageId`, 'Página de runas não encontrada.');
    }
  });
  return details;
}

// Cross-field rules R5-R8 and R10. Pure: needs only the input, nicknames, champion names and
// the mode name, so the same checks can run in the wizard.
export function checkMatchRules(input, { nicknameOf, championNameOf, modeName }) {
  const details = [];
  const fail = (path, message) => details.push({ path, message });
  const ps = input.participants;

  // R5: exactly 10 participants, 5 per team.
  const perTeam = (team) => ps.filter((p) => p.team === team).length;
  if (ps.length !== 10 || TEAMS.some((team) => perTeam(team) !== 5)) {
    fail('participants', 'Cada equipe precisa de 5 jogadores.');
  }

  const rolesTaken = new Set();
  const playerTeam = new Map();
  const championsTaken = new Set();
  const championPerTeam = modeName === ONE_FOR_ALL;

  ps.forEach((p, i) => {
    const at = `participants.${i}`;

    // R6: each team has each role exactly once (with R5, all five roles are covered).
    const roleKey = `${p.team}:${p.role}`;
    if (rolesTaken.has(roleKey)) {
      fail(`${at}.role`, `${p.role} já está preenchida no Time ${TEAM_LABEL[p.team]}.`);
    }
    rolesTaken.add(roleKey);

    // R7: a player appears once in the match.
    if (playerTeam.has(p.playerId)) {
      fail(
        `${at}.playerId`,
        `${nicknameOf(p.playerId)} já está no Time ${TEAM_LABEL[playerTeam.get(p.playerId)]}. ` +
          'Cada jogador só pode aparecer uma vez por partida.',
      );
    } else {
      playerTeam.set(p.playerId, p.team);
    }

    // R8: a champion appears once per match; in One For All, once per team.
    const championKey = championPerTeam ? `${p.team}:${p.championId}` : `${p.championId}`;
    if (championsTaken.has(championKey)) {
      fail(`${at}.championId`, `${championNameOf(p.championId)} já foi escolhido nesta partida.`);
    }
    championsTaken.add(championKey);
  });

  // R10: a team's kills cannot exceed the other team's deaths.
  const sum = (team, key) => ps.filter((p) => p.team === team).reduce((t, p) => t + p[key], 0);
  for (const team of TEAMS) {
    const other = team === 'AZUL' ? 'VERMELHO' : 'AZUL';
    if (sum(team, 'kills') > sum(other, 'deaths')) {
      fail(
        `teams.${team}.kills`,
        `Abates do Time ${TEAM_LABEL[team]} excedem as mortes do adversário.`,
      );
    }
  }

  return details;
}

// Validates R1 and R5-R13 (shape rules already passed), then inserts the match atomically.
export async function createMatch(input) {
  const refs = await loadReferences(input);
  const missing = checkReferences(input, refs);
  if (missing.length > 0) throw validationError(missing, 'Dados da partida inválidos.');

  const broken = checkMatchRules(input, {
    nicknameOf: (id) => refs.players.get(id).nickname,
    championNameOf: (id) => refs.champions.get(id).name,
    modeName: refs.modes.get(input.modeId).name,
  });
  if (broken.length > 0) throw validationError(broken, 'Dados da partida inválidos.');

  // One transaction, 5 statements: PARTIDA, all PARTICIPACAO rows, then items, spells and
  // rune pages, each batched. Any failure rolls back everything (SPEC 7.2).
  return withTransaction(async (client) => {
    const matchId = await matchRepository.insertMatch(client, input);
    const participationIdOf = await matchRepository.insertParticipations(
      client,
      matchId,
      input.participants,
    );
    const rowsFor = (toRows) =>
      input.participants.flatMap((p) => toRows(p, participationIdOf.get(p.playerId)));

    await matchRepository.insertItems(
      client,
      rowsFor((p, participationId) => p.itemIds.map((itemId) => ({ participationId, itemId }))),
    );
    // spellIds[0] is slot 1, spellIds[1] is slot 2.
    await matchRepository.insertSpells(
      client,
      rowsFor((p, participationId) =>
        p.spellIds.map((spellId, i) => ({ participationId, slot: i + 1, spellId })),
      ),
    );
    await matchRepository.insertRunePages(
      client,
      rowsFor((p, participationId) => [{ participationId, runePageId: p.runePageId }]),
    );
    return matchId;
  });
}
