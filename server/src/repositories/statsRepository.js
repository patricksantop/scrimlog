import { partidas } from '../db/mongo.js';

const WON = { $eq: ['$participacoes.equipe', '$equipeVencedora'] };

// Every participation as its own document, with the fields of its match.
const allParticipations = [{ $unwind: '$participacoes' }];

const lookupName = (from, field) => [
  { $lookup: { from, localField: '_id', foreignField: '_id', as: 'ref' } },
  { $set: { [field]: { $first: `$ref.${field}` } } },
];

// (kills + assists) / max(deaths, 1) rounded to 2 decimals, half away from zero, computed with
// integers so the result is exactly what PostgreSQL's ROUND(numeric, 2) gave.
function roundedKda(killsAndAssists, deaths) {
  const d = Math.max(deaths, 1);
  return Math.floor((200 * killsAndAssists + d) / (2 * d)) / 100;
}

// Best overall KDA among players with at least minMatches matches.
export async function findTopKda(minMatches) {
  const [top] = await partidas
    .aggregate([
      ...allParticipations,
      {
        $group: {
          _id: '$participacoes.jogadorId',
          matches: { $sum: 1 },
          killsAndAssists: { $sum: { $add: ['$participacoes.kills', '$participacoes.assists'] } },
          deaths: { $sum: '$participacoes.deaths' },
        },
      },
      { $match: { matches: { $gte: minMatches } } },
      { $set: { ratio: { $divide: ['$killsAndAssists', { $max: ['$deaths', 1] }] } } },
      { $sort: { ratio: -1, _id: 1 } },
      { $limit: 1 },
      ...lookupName('jogadores', 'nickname'),
    ])
    .toArray();
  if (!top) return null;
  return {
    id: top._id,
    nickname: top.nickname,
    matches: top.matches,
    kda: roundedKda(top.killsAndAssists, top.deaths),
  };
}

// Highest win rate among champions with at least minMatches matches.
export async function findBestChampion(minMatches) {
  const [best] = await partidas
    .aggregate([
      ...allParticipations,
      {
        $group: {
          _id: '$participacoes.campeaoId',
          matches: { $sum: 1 },
          wins: { $sum: { $cond: [WON, 1, 0] } },
        },
      },
      { $match: { matches: { $gte: minMatches } } },
      { $set: { rate: { $divide: ['$wins', '$matches'] } } },
      { $sort: { rate: -1, matches: -1, _id: 1 } },
      { $limit: 1 },
      ...lookupName('campeoes', 'nomeCampeao'),
      { $project: { _id: 0, id: '$_id', name: '$nomeCampeao', matches: 1, wins: 1 } },
    ])
    .toArray();
  return best ?? null;
}

export async function findMostMatches() {
  const [most] = await partidas
    .aggregate([
      ...allParticipations,
      { $group: { _id: '$participacoes.jogadorId', matches: { $sum: 1 } } },
      { $sort: { matches: -1, _id: 1 } },
      { $limit: 1 },
      ...lookupName('jogadores', 'nickname'),
      { $project: { _id: 0, id: '$_id', nickname: 1, matches: 1 } },
    ])
    .toArray();
  return most ?? null;
}
