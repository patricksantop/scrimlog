import { campeoes, feiticos, itens, jogadores, modosJogo, paginasRunas } from '../db/mongo.js';

export function findPlayers() {
  return jogadores
    .find({}, { projection: { _id: 0, id: '$_id', nickname: 1 } })
    .sort({ nickname: 1 })
    .toArray();
}

export function findChampions() {
  return campeoes
    .find({}, { projection: { _id: 0, id: '$_id', name: '$nomeCampeao', class: '$classe' } })
    .sort({ nomeCampeao: 1 })
    .toArray();
}

export function findItems() {
  return itens
    .find(
      {},
      {
        projection: {
          _id: 0,
          id: '$_id',
          name: '$nomeItem',
          category: '$categoria',
          cost: '$custo',
        },
      },
    )
    .sort({ nomeItem: 1 })
    .toArray();
}

export function findSpells() {
  return feiticos
    .find({}, { projection: { _id: 0, id: '$_id', name: '$nomeFeitico' } })
    .sort({ nomeFeitico: 1 })
    .toArray();
}

// Each rune page with its primary and secondary path names. Two $lookup stages replace the two
// joins through PAGINA_RUNAS_CAMINHO.
export function findRunePages() {
  return paginasRunas
    .aggregate([
      { $sort: { nomePaginaRuna: 1 } },
      {
        $lookup: {
          from: 'caminhosRuna',
          localField: 'caminhos.primariaId',
          foreignField: '_id',
          as: 'primaria',
        },
      },
      {
        $lookup: {
          from: 'caminhosRuna',
          localField: 'caminhos.secundariaId',
          foreignField: '_id',
          as: 'secundaria',
        },
      },
      {
        $project: {
          _id: 0,
          id: '$_id',
          name: '$nomePaginaRuna',
          primaryPath: { $ifNull: [{ $first: '$primaria.nomeCaminhoRuna' }, null] },
          secondaryPath: { $ifNull: [{ $first: '$secundaria.nomeCaminhoRuna' }, null] },
        },
      },
    ])
    .toArray();
}

export function findModes() {
  return modosJogo
    .find({}, { projection: { _id: 0, id: '$_id', name: '$nomeModoJogo', map: '$mapa' } })
    .sort({ _id: 1 })
    .toArray();
}

// Which of the given filter ids exist. A missing id counts as present.
export async function filterIdsExist({ playerId, championId, modeId }) {
  const exists = async (collection, id) =>
    id === undefined ||
    id === null ||
    (await collection.countDocuments({ _id: id }, { limit: 1 })) > 0;
  const [player, champion, mode] = await Promise.all([
    exists(jogadores, playerId),
    exists(campeoes, championId),
    exists(modosJogo, modeId),
  ]);
  return { player, champion, mode };
}

// R1 (SPEC 7.2): which of the referenced ids exist. MongoDB has no foreign keys, so this check
// is what keeps every id stored in a match pointing at a real document.
export async function findExistingReferences({
  modeIds,
  playerIds,
  championIds,
  itemIds,
  spellIds,
  runePageIds,
}) {
  const find = (collection, ids, projection) =>
    collection
      .find({ _id: { $in: ids } }, { projection: { _id: 0, id: '$_id', ...projection } })
      .toArray();
  const [modes, players, champions, items, spells, runePages] = await Promise.all([
    find(modosJogo, modeIds, { name: '$nomeModoJogo' }),
    find(jogadores, playerIds, { nickname: 1 }),
    find(campeoes, championIds, { name: '$nomeCampeao' }),
    find(itens, itemIds, {}),
    find(feiticos, spellIds, {}),
    find(paginasRunas, runePageIds, {}),
  ]);
  return { modes, players, champions, items, spells, runePages };
}
