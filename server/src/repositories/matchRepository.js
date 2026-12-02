import { contadores, partidas } from '../db/mongo.js';
import { dateTimeString, dayStart, nextDayStart } from '../db/dates.js';

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];

// A participation won when its team is the match winner. Computed, never stored (SPEC 7.3).
const WON = { $eq: ['$participacoes.equipe', '$equipeVencedora'] };

// $lookup of one referenced document, kept as a single field (null when missing).
const lookupOne = (from, localField, as) => [
  { $lookup: { from, localField, foreignField: '_id', as } },
  { $set: { [as]: { $first: `$${as}` } } },
];

// SPEC 6.1: one row per participation, every filter optional, newest first.
// Filters on the match (mode, dates) and on the participation (player, champion, role) are
// applied before $unwind with $elemMatch, so the indexes on partidas are used; the same
// filters run again after $unwind to keep only the matching participation of each match.
export async function search({
  playerId,
  championId,
  role,
  modeId,
  result,
  from,
  to,
  limit,
  offset,
}) {
  const matchFilter = {};
  if (modeId !== undefined) matchFilter.modoJogoId = modeId;
  if (from || to) {
    matchFilter.dataHora = {};
    if (from) matchFilter.dataHora.$gte = dayStart(from);
    if (to) matchFilter.dataHora.$lt = nextDayStart(to);
  }
  const participationFilter = {};
  if (playerId !== undefined) participationFilter.jogadorId = playerId;
  if (championId !== undefined) participationFilter.campeaoId = championId;
  if (role !== undefined) participationFilter.rota = role;
  if (Object.keys(participationFilter).length > 0) {
    matchFilter.participacoes = { $elemMatch: participationFilter };
  }
  const afterUnwind = Object.fromEntries(
    Object.entries(participationFilter).map(([key, value]) => [`participacoes.${key}`, value]),
  );
  if (result !== undefined) afterUnwind.$expr = { $eq: [WON, result === 'win'] };

  const [page] = await partidas
    .aggregate([
      { $match: matchFilter },
      { $unwind: '$participacoes' },
      { $match: afterUnwind },
      { $sort: { dataHora: -1, 'participacoes.idParticipacao': 1 } },
      {
        $facet: {
          total: [{ $count: 'n' }],
          rows: [
            { $skip: offset },
            { $limit: limit },
            ...lookupOne('modosJogo', 'modoJogoId', 'modo'),
            ...lookupOne('jogadores', 'participacoes.jogadorId', 'jogador'),
            ...lookupOne('campeoes', 'participacoes.campeaoId', 'campeao'),
            {
              $project: {
                _id: 0,
                participationId: '$participacoes.idParticipacao',
                matchId: '$_id',
                date: dateTimeString('$dataHora'),
                mode: '$modo.nomeModoJogo',
                playerId: '$participacoes.jogadorId',
                nickname: '$jogador.nickname',
                championId: '$participacoes.campeaoId',
                champion: '$campeao.nomeCampeao',
                role: '$participacoes.rota',
                team: '$participacoes.equipe',
                kills: '$participacoes.kills',
                deaths: '$participacoes.deaths',
                assists: '$participacoes.assists',
                gold: '$participacoes.ouro',
                damage: '$participacoes.danoCausado',
                won: WON,
              },
            },
          ],
        },
      },
    ])
    .toArray();
  return { total: page.total[0]?.n ?? 0, rows: page.rows };
}

// Latest matches with per-team totals and each team's highest-KDA player (one row per team).
// $top picks the "star" inside $group, as DISTINCT ON did in PostgreSQL.
export function findRecent(limit) {
  return partidas
    .aggregate([
      { $sort: { dataHora: -1, _id: -1 } },
      { $limit: limit },
      ...lookupOne('modosJogo', 'modoJogoId', 'modo'),
      { $unwind: '$participacoes' },
      {
        $set: {
          kda: {
            $divide: [
              { $add: ['$participacoes.kills', '$participacoes.assists'] },
              { $max: ['$participacoes.deaths', 1] },
            ],
          },
        },
      },
      {
        $group: {
          _id: { matchId: '$_id', team: '$participacoes.equipe' },
          dataHora: { $first: '$dataHora' },
          durationSec: { $first: '$duracao' },
          mode: { $first: '$modo.nomeModoJogo' },
          winner: { $first: '$equipeVencedora' },
          teamKills: { $sum: '$participacoes.kills' },
          teamGold: { $sum: '$participacoes.ouro' },
          star: {
            $top: {
              sortBy: { kda: -1, 'participacoes.kills': -1, 'participacoes.idParticipacao': 1 },
              output: '$participacoes',
            },
          },
        },
      },
      ...lookupOne('jogadores', 'star.jogadorId', 'starPlayer'),
      ...lookupOne('campeoes', 'star.campeaoId', 'starChampion'),
      { $sort: { dataHora: -1, '_id.matchId': -1, '_id.team': 1 } },
      {
        $project: {
          _id: 0,
          matchId: '$_id.matchId',
          date: dateTimeString('$dataHora'),
          durationSec: 1,
          mode: 1,
          winner: 1,
          team: '$_id.team',
          teamKills: 1,
          teamGold: 1,
          starNickname: '$starPlayer.nickname',
          starChampion: '$starChampion.nomeCampeao',
          starKills: '$star.kills',
          starDeaths: '$star.deaths',
          starAssists: '$star.assists',
        },
      },
    ])
    .toArray();
}

export async function findById(matchId) {
  const [match] = await partidas
    .aggregate([
      { $match: { _id: matchId } },
      ...lookupOne('modosJogo', 'modoJogoId', 'modo'),
      {
        $project: {
          _id: 0,
          matchId: '$_id',
          date: dateTimeString('$dataHora'),
          durationSec: '$duracao',
          winner: '$equipeVencedora',
          modeName: '$modo.nomeModoJogo',
          modeMap: '$modo.mapa',
        },
      },
    ])
    .toArray();
  return match ?? null;
}

// Participants of a match with build, spells and rune page. Items come back ordered by id and
// spells by slot, as the PostgreSQL version did.
const namesInOrder = (ids, docs, nameField) => ({
  $map: {
    input: ids,
    as: 'id',
    in: {
      $getField: {
        field: nameField,
        input: { $first: { $filter: { input: docs, cond: { $eq: ['$$this._id', '$$id'] } } } },
      },
    },
  },
});

export function findParticipants(matchId) {
  return partidas
    .aggregate([
      { $match: { _id: matchId } },
      { $unwind: '$participacoes' },
      { $replaceWith: '$participacoes' },
      ...lookupOne('jogadores', 'jogadorId', 'jogador'),
      ...lookupOne('campeoes', 'campeaoId', 'campeao'),
      { $lookup: { from: 'itens', localField: 'itemIds', foreignField: '_id', as: 'itemDocs' } },
      {
        $lookup: {
          from: 'feiticos',
          localField: 'feiticos.feiticoId',
          foreignField: '_id',
          as: 'spellDocs',
        },
      },
      {
        $lookup: {
          from: 'paginasRunas',
          localField: 'paginaRunasId',
          foreignField: '_id',
          as: 'runePage',
          pipeline: [
            ...lookupOne('caminhosRuna', 'caminhos.primariaId', 'primaria'),
            ...lookupOne('caminhosRuna', 'caminhos.secundariaId', 'secundaria'),
            {
              $lookup: {
                from: 'runas',
                localField: 'runaIds',
                foreignField: '_id',
                as: 'runaDocs',
              },
            },
            {
              $project: {
                _id: 0,
                name: '$nomePaginaRuna',
                primaryPath: { $ifNull: ['$primaria.nomeCaminhoRuna', null] },
                secondaryPath: { $ifNull: ['$secundaria.nomeCaminhoRuna', null] },
                runes: { $sortArray: { input: '$runaDocs', sortBy: { _id: 1 } } },
              },
            },
            { $set: { runes: '$runes.nomeRuna' } },
          ],
        },
      },
      { $set: { roleOrder: { $indexOfArray: [ROLES, '$rota'] } } },
      { $sort: { equipe: 1, roleOrder: 1 } },
      {
        $project: {
          _id: 0,
          participationId: '$idParticipacao',
          team: '$equipe',
          role: '$rota',
          playerId: '$jogadorId',
          nickname: '$jogador.nickname',
          championId: '$campeaoId',
          champion: '$campeao.nomeCampeao',
          finalLevel: '$nivelFinal',
          kills: 1,
          deaths: 1,
          assists: 1,
          gold: '$ouro',
          damage: '$danoCausado',
          items: { $sortArray: { input: '$itemDocs', sortBy: { _id: 1 } } },
          spells: namesInOrder(
            {
              $map: {
                input: { $sortArray: { input: '$feiticos', sortBy: { slot: 1 } } },
                in: '$$this.feiticoId',
              },
            },
            '$spellDocs',
            'nomeFeitico',
          ),
          runePage: { $ifNull: [{ $first: '$runePage' }, null] },
        },
      },
      { $set: { items: '$items.nomeItem' } },
    ])
    .toArray();
}

// ---------- Writes ----------

// MongoDB has no IDENTITY columns: the contadores collection hands out the next ids. One
// atomic $inc reserves the match id, another reserves a block of participation ids.
export async function reserveIds(participationCount) {
  const next = (name, by) =>
    contadores.findOneAndUpdate(
      { _id: name },
      { $inc: { seq: by } },
      { upsert: true, returnDocument: 'after' },
    );
  const match = await next('partidas', 1);
  const participations = await next('participacoes', participationCount);
  const first = participations.seq - participationCount + 1;
  return {
    matchId: match.seq,
    participationIds: Array.from({ length: participationCount }, (_, i) => first + i),
  };
}

// The match and its 10 participations are one document, so this single insert is atomic:
// it is stored whole or not at all, with no transaction needed (SPEC 7.2).
export async function insertMatch(document) {
  await partidas.insertOne(document);
  return document._id;
}

// Not exposed by the API (v1 has no delete); tests use it to remove the matches they create.
// The participations go with it: they live inside the match document.
export async function deleteMatch(matchId) {
  await partidas.deleteOne({ _id: matchId });
}
