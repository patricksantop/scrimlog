import * as matchRepository from '../repositories/matchRepository.js';
import * as lookupRepository from '../repositories/lookupRepository.js';
import { notFoundError, validationError } from '../errors.js';
import { resultOf } from './format.js';

const TEAMS = ['AZUL', 'VERMELHO'];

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
