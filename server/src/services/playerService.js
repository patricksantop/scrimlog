import * as playerRepository from '../repositories/playerRepository.js';
import { notFoundError } from '../errors.js';
import { kda, resultOf, round, winRate } from './format.js';

const HISTORY_LIMIT = 20;

// The search text is matched literally: LIKE wildcards in it are escaped.
const escapeLike = (text) => text.replace(/[\\%_]/g, (ch) => '\\' + ch);

export async function listPlayers(q) {
  const rows = await playerRepository.findAll(q ? escapeLike(q) : null);
  return rows.map((p) => ({ ...p, winRate: winRate(p.wins, p.matches) }));
}

export async function getPlayerProfile(playerId) {
  const player = await playerRepository.findById(playerId);
  if (!player) throw notFoundError('Jogador não encontrado.');

  const [ranks, totals, mainRole, mastery, history] = await Promise.all([
    playerRepository.findRanks(playerId),
    playerRepository.findSummary(playerId),
    playerRepository.findMainRole(playerId),
    playerRepository.findMastery(playerId),
    playerRepository.findHistory(playerId, HISTORY_LIMIT),
  ]);

  const { matches, wins, kills, deaths, assists } = totals;
  const average = (value) => (matches > 0 ? round(value / matches, 1) : 0);

  return {
    player,
    ranks,
    summary: {
      matches,
      wins,
      winRate: winRate(wins, matches),
      avgKills: average(kills),
      avgDeaths: average(deaths),
      avgAssists: average(assists),
      kda: kda(kills, deaths, assists),
      mainRole,
    },
    mastery: mastery.map((m) => ({
      champion: { id: m.championId, name: m.champion },
      level: m.level,
      points: m.points,
      lastPlayed: m.lastPlayed,
    })),
    history: history.map((h) => ({
      matchId: h.matchId,
      date: h.date,
      mode: h.mode,
      champion: { id: h.championId, name: h.champion },
      role: h.role,
      team: h.team,
      kills: h.kills,
      deaths: h.deaths,
      assists: h.assists,
      result: resultOf(h.won),
    })),
  };
}
