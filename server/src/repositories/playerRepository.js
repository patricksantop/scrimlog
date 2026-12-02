import { jogadores, partidas } from '../db/mongo.js';
import { dateString, dateTimeString } from '../db/dates.js';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
const WON = { $eq: ['$participacoes.equipe', '$equipeVencedora'] };

// The search text is matched literally: regular-expression characters in it are escaped.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Only this player's participations, with the fields of their match next to them.
const participationsOf = (playerId) => [
  { $match: { 'participacoes.jogadorId': playerId } },
  { $unwind: '$participacoes' },
  { $match: { 'participacoes.jogadorId': playerId } },
];

// Players with their match count, wins and last match; optional case-insensitive nickname
// search. The $lookup keeps players with no matches (the LEFT JOIN of the SQL version).
export function findAll(q) {
  return jogadores
    .aggregate([
      ...(q ? [{ $match: { nickname: { $regex: escapeRegex(q), $options: 'i' } } }] : []),
      {
        $lookup: {
          from: 'partidas',
          localField: '_id',
          foreignField: 'participacoes.jogadorId',
          let: { playerId: '$_id' },
          as: 'jogos',
          pipeline: [
            { $unwind: '$participacoes' },
            { $match: { $expr: { $eq: ['$participacoes.jogadorId', '$$playerId'] } } },
            { $project: { _id: 0, dataHora: 1, won: WON } },
          ],
        },
      },
      {
        $project: {
          _id: 0,
          id: '$_id',
          nickname: 1,
          level: '$nivel',
          matches: { $size: '$jogos' },
          wins: { $size: { $filter: { input: '$jogos', cond: '$$this.won' } } },
          lastPlayed: {
            $cond: [
              { $gt: [{ $size: '$jogos' }, 0] },
              dateTimeString({ $max: '$jogos.dataHora' }),
              null,
            ],
          },
        },
      },
      { $sort: { matches: -1, nickname: 1 } },
    ])
    .toArray();
}

export function findById(playerId) {
  return jogadores.findOne(
    { _id: playerId },
    { projection: { _id: 0, id: '$_id', nickname: 1, level: '$nivel' } },
  );
}

// Competitive profiles are embedded in the player; the mode name comes from modosJogo.
export function findRanks(playerId) {
  return jogadores
    .aggregate([
      { $match: { _id: playerId } },
      { $unwind: '$perfisCompetitivos' },
      { $replaceWith: '$perfisCompetitivos' },
      { $lookup: { from: 'modosJogo', localField: 'modoJogoId', foreignField: '_id', as: 'modo' } },
      { $unwind: '$modo' },
      { $sort: { modoJogoId: 1 } },
      {
        $project: {
          _id: 0,
          mode: '$modo.nomeModoJogo',
          highestTier: '$maiorElo',
          division: '$divisao',
          mmr: '$MMR',
          lp: '$PDL',
        },
      },
    ])
    .toArray();
}

export async function findSummary(playerId) {
  const [summary] = await partidas
    .aggregate([
      ...participationsOf(playerId),
      {
        $group: {
          _id: null,
          matches: { $sum: 1 },
          wins: { $sum: { $cond: [WON, 1, 0] } },
          kills: { $sum: '$participacoes.kills' },
          deaths: { $sum: '$participacoes.deaths' },
          assists: { $sum: '$participacoes.assists' },
        },
      },
      { $project: { _id: 0 } },
    ])
    .toArray();
  return summary ?? { matches: 0, wins: 0, kills: 0, deaths: 0, assists: 0 };
}

// Most played role; ties go to the role that comes first in TOP..SUPORTE order.
export async function findMainRole(playerId) {
  const [mainRole] = await partidas
    .aggregate([
      ...participationsOf(playerId),
      { $group: { _id: '$participacoes.rota', count: { $sum: 1 } } },
      { $set: { roleOrder: { $indexOfArray: [ROLES, '$_id'] } } },
      { $sort: { count: -1, roleOrder: 1 } },
      { $limit: 1 },
      { $project: { _id: 0, role: '$_id', count: 1 } },
    ])
    .toArray();
  return mainRole ?? null;
}

export function findMastery(playerId) {
  return jogadores
    .aggregate([
      { $match: { _id: playerId } },
      { $unwind: '$maestrias' },
      { $replaceWith: '$maestrias' },
      {
        $lookup: { from: 'campeoes', localField: 'campeaoId', foreignField: '_id', as: 'campeao' },
      },
      { $unwind: '$campeao' },
      { $sort: { pontuacao: -1, 'campeao.nomeCampeao': 1 } },
      {
        $project: {
          _id: 0,
          championId: '$campeaoId',
          champion: '$campeao.nomeCampeao',
          level: '$nivel',
          points: '$pontuacao',
          lastPlayed: dateString('$dataUltimaPartida'),
        },
      },
    ])
    .toArray();
}

export function findHistory(playerId, limit) {
  return partidas
    .aggregate([
      ...participationsOf(playerId),
      { $sort: { dataHora: -1, _id: -1 } },
      { $limit: limit },
      { $lookup: { from: 'modosJogo', localField: 'modoJogoId', foreignField: '_id', as: 'modo' } },
      {
        $lookup: {
          from: 'campeoes',
          localField: 'participacoes.campeaoId',
          foreignField: '_id',
          as: 'campeao',
        },
      },
      { $unwind: '$modo' },
      { $unwind: '$campeao' },
      {
        $project: {
          _id: 0,
          matchId: '$_id',
          date: dateTimeString('$dataHora'),
          mode: '$modo.nomeModoJogo',
          championId: '$participacoes.campeaoId',
          champion: '$campeao.nomeCampeao',
          role: '$participacoes.rota',
          team: '$participacoes.equipe',
          kills: '$participacoes.kills',
          deaths: '$participacoes.deaths',
          assists: '$participacoes.assists',
          won: WON,
        },
      },
    ])
    .toArray();
}
