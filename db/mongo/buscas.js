// The searches of the project, each in its original SQL (PostgreSQL) and in MongoDB.
// Run them all against the migrated database and print query + result:
//
//   npm run db:buscas            (or: node db/mongo/buscas.js [--db <name>] [--json <out>])
//
// The pipelines are the same ones the API runs (server/src/repositories), written here with
// fixed example values so they can be pasted into mongosh or MongoDB Compass.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { connect, dbNameFromArgs } from './connection.js';

const WON = { $eq: ['$participacoes.equipe', '$equipeVencedora'] };
const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];

export const buscas = [
  {
    titulo: 'Busca filtrada: vitórias do jogador Faker (id 1) na rota MID',
    descricao:
      'Tela de busca. Filtra participações por jogador, rota e resultado, mais recentes primeiro, com o nome do modo, do jogador e do campeão.',
    sql: `SELECT pa.idparticipacao, pt.idpartida, pt.datahora, m.nomemodojogo, j.nickname,
       c.nomecampeao, pa.rota, pa.kills, pa.deaths, pa.assists
FROM participacao pa
JOIN partida pt  ON pt.idpartida = pa.idpartida
JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
JOIN jogador j   ON j.idjogador = pa.idjogador
JOIN campeao c   ON c.idcampeao = pa.idcampeao
WHERE j.idjogador = 1 AND pa.rota = 'MID' AND pa.equipe = pt.equipevencedora
ORDER BY pt.datahora DESC, pa.idparticipacao
LIMIT 5;`,
    colecao: 'partidas',
    pipeline: [
      { $match: { participacoes: { $elemMatch: { jogadorId: 1, rota: 'MID' } } } },
      { $unwind: '$participacoes' },
      {
        $match: {
          'participacoes.jogadorId': 1,
          'participacoes.rota': 'MID',
          $expr: WON,
        },
      },
      { $sort: { dataHora: -1, 'participacoes.idParticipacao': 1 } },
      { $limit: 5 },
      { $lookup: { from: 'modosJogo', localField: 'modoJogoId', foreignField: '_id', as: 'modo' } },
      {
        $lookup: {
          from: 'jogadores',
          localField: 'participacoes.jogadorId',
          foreignField: '_id',
          as: 'jogador',
        },
      },
      {
        $lookup: {
          from: 'campeoes',
          localField: 'participacoes.campeaoId',
          foreignField: '_id',
          as: 'campeao',
        },
      },
      {
        $project: {
          _id: 0,
          idParticipacao: '$participacoes.idParticipacao',
          idPartida: '$_id',
          dataHora: 1,
          modo: { $first: '$modo.nomeModoJogo' },
          nickname: { $first: '$jogador.nickname' },
          campeao: { $first: '$campeao.nomeCampeao' },
          rota: '$participacoes.rota',
          kills: '$participacoes.kills',
          deaths: '$participacoes.deaths',
          assists: '$participacoes.assists',
        },
      },
    ],
  },
  {
    titulo: 'Detalhe da partida 5: participantes com itens, feitiços e página de runas',
    descricao:
      'Tela da partida. No SQL são 9 tabelas (3 subconsultas agregadas para não multiplicar linhas); no MongoDB os dados já estão no documento e só os nomes vêm por $lookup.',
    sql: `SELECT pa.equipe, pa.rota, j.nickname, c.nomecampeao,
       (SELECT json_agg(i.nomeitem ORDER BY i.iditem) FROM participacao_item pi
        JOIN item i ON i.iditem = pi.iditem WHERE pi.idparticipacao = pa.idparticipacao) AS itens,
       (SELECT json_agg(f.nomefeitico ORDER BY pf.slot) FROM participacao_feitico pf
        JOIN feitico f ON f.idfeitico = pf.idfeitico WHERE pf.idparticipacao = pa.idparticipacao) AS feiticos,
       (SELECT pr.nomepaginaruna FROM participacao_pagina_runas ppr
        JOIN pagina_runas pr ON pr.idpaginarunas = ppr.idpaginarunas
        WHERE ppr.idparticipacao = pa.idparticipacao) AS pagina_runas
FROM participacao pa
JOIN jogador j ON j.idjogador = pa.idjogador
JOIN campeao c ON c.idcampeao = pa.idcampeao
WHERE pa.idpartida = 5
ORDER BY pa.equipe, array_position(ARRAY['TOP','JUNGLE','MID','ADC','SUPORTE'], pa.rota);`,
    colecao: 'partidas',
    pipeline: [
      { $match: { _id: 5 } },
      { $unwind: '$participacoes' },
      { $replaceWith: '$participacoes' },
      {
        $lookup: { from: 'jogadores', localField: 'jogadorId', foreignField: '_id', as: 'jogador' },
      },
      {
        $lookup: { from: 'campeoes', localField: 'campeaoId', foreignField: '_id', as: 'campeao' },
      },
      { $lookup: { from: 'itens', localField: 'itemIds', foreignField: '_id', as: 'itens' } },
      {
        $lookup: {
          from: 'feiticos',
          localField: 'feiticos.feiticoId',
          foreignField: '_id',
          as: 'feiticoDocs',
        },
      },
      {
        $lookup: {
          from: 'paginasRunas',
          localField: 'paginaRunasId',
          foreignField: '_id',
          as: 'pagina',
        },
      },
      { $set: { ordemRota: { $indexOfArray: [ROLES, '$rota'] } } },
      { $sort: { equipe: 1, ordemRota: 1 } },
      {
        $project: {
          _id: 0,
          equipe: 1,
          rota: 1,
          nickname: { $first: '$jogador.nickname' },
          campeao: { $first: '$campeao.nomeCampeao' },
          itens: { $sortArray: { input: '$itens', sortBy: { _id: 1 } } },
          // In slot order: slot 1, then slot 2.
          feiticos: {
            $map: {
              input: { $sortArray: { input: '$feiticos', sortBy: { slot: 1 } } },
              as: 'f',
              in: {
                $getField: {
                  field: 'nomeFeitico',
                  input: {
                    $first: {
                      $filter: {
                        input: '$feiticoDocs',
                        cond: { $eq: ['$$this._id', '$$f.feiticoId'] },
                      },
                    },
                  },
                },
              },
            },
          },
          paginaRunas: { $first: '$pagina.nomePaginaRuna' },
        },
      },
      { $set: { itens: '$itens.nomeItem' } },
    ],
  },
  {
    titulo: 'Perfil do jogador 1: partidas, vitórias e médias',
    descricao: 'Resumo da tela de perfil, agrupando as participações de um jogador.',
    sql: `SELECT COUNT(*) AS partidas,
       COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora) AS vitorias,
       ROUND(AVG(pa.kills), 1) AS media_kills, ROUND(AVG(pa.deaths), 1) AS media_deaths,
       ROUND(AVG(pa.assists), 1) AS media_assists
FROM participacao pa
JOIN partida pt ON pt.idpartida = pa.idpartida
WHERE pa.idjogador = 1;`,
    colecao: 'partidas',
    pipeline: [
      { $match: { 'participacoes.jogadorId': 1 } },
      { $unwind: '$participacoes' },
      { $match: { 'participacoes.jogadorId': 1 } },
      {
        $group: {
          _id: null,
          partidas: { $sum: 1 },
          vitorias: { $sum: { $cond: [WON, 1, 0] } },
          mediaKills: { $avg: '$participacoes.kills' },
          mediaDeaths: { $avg: '$participacoes.deaths' },
          mediaAssists: { $avg: '$participacoes.assists' },
        },
      },
      {
        $project: {
          _id: 0,
          partidas: 1,
          vitorias: 1,
          mediaKills: { $round: ['$mediaKills', 1] },
          mediaDeaths: { $round: ['$mediaDeaths', 1] },
          mediaAssists: { $round: ['$mediaAssists', 1] },
        },
      },
    ],
  },
  {
    titulo: 'Maestria do jogador 1 com o nome de cada campeão',
    descricao:
      'MAESTRIA virou um array dentro do jogador: não há junção com JOGADOR, só com campeoes para o nome.',
    sql: `SELECT c.nomecampeao, ma.nivel, ma.pontuacao, ma.dataultimapartida
FROM maestria ma
JOIN campeao c ON c.idcampeao = ma.idcampeao
WHERE ma.idjogador = 1
ORDER BY ma.pontuacao DESC, c.nomecampeao;`,
    colecao: 'jogadores',
    pipeline: [
      { $match: { _id: 1 } },
      { $unwind: '$maestrias' },
      {
        $lookup: {
          from: 'campeoes',
          localField: 'maestrias.campeaoId',
          foreignField: '_id',
          as: 'campeao',
        },
      },
      { $unwind: '$campeao' },
      { $sort: { 'maestrias.pontuacao': -1, 'campeao.nomeCampeao': 1 } },
      {
        $project: {
          _id: 0,
          campeao: '$campeao.nomeCampeao',
          nivel: '$maestrias.nivel',
          pontuacao: '$maestrias.pontuacao',
          dataUltimaPartida: '$maestrias.dataUltimaPartida',
        },
      },
    ],
  },
  {
    titulo: 'Destaque: jogador com melhor KDA (mínimo de 5 partidas)',
    descricao: 'Primeiro destaque da tela inicial. HAVING vira um $match depois do $group.',
    sql: `SELECT j.nickname, COUNT(*) AS partidas,
       ROUND(SUM(pa.kills + pa.assists)::numeric / GREATEST(SUM(pa.deaths), 1), 2) AS kda
FROM participacao pa
JOIN jogador j ON j.idjogador = pa.idjogador
GROUP BY j.idjogador
HAVING COUNT(*) >= 5
ORDER BY kda DESC, j.idjogador
LIMIT 1;`,
    colecao: 'partidas',
    pipeline: [
      { $unwind: '$participacoes' },
      {
        $group: {
          _id: '$participacoes.jogadorId',
          partidas: { $sum: 1 },
          killsAssists: { $sum: { $add: ['$participacoes.kills', '$participacoes.assists'] } },
          deaths: { $sum: '$participacoes.deaths' },
        },
      },
      { $match: { partidas: { $gte: 5 } } },
      { $set: { kda: { $divide: ['$killsAssists', { $max: ['$deaths', 1] }] } } },
      { $sort: { kda: -1, _id: 1 } },
      { $limit: 1 },
      { $lookup: { from: 'jogadores', localField: '_id', foreignField: '_id', as: 'jogador' } },
      {
        $project: {
          _id: 0,
          nickname: { $first: '$jogador.nickname' },
          partidas: 1,
          kda: { $round: ['$kda', 2] },
        },
      },
    ],
  },
  {
    titulo: 'Destaque: campeão com maior taxa de vitória (mínimo de 10 partidas)',
    descricao: 'Segundo destaque da tela inicial.',
    sql: `SELECT c.nomecampeao, COUNT(*) AS partidas,
       COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora) AS vitorias
FROM participacao pa
JOIN partida pt ON pt.idpartida = pa.idpartida
JOIN campeao c  ON c.idcampeao = pa.idcampeao
GROUP BY c.idcampeao
HAVING COUNT(*) >= 10
ORDER BY COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora)::numeric / COUNT(*) DESC,
         COUNT(*) DESC, c.idcampeao
LIMIT 1;`,
    colecao: 'partidas',
    pipeline: [
      { $unwind: '$participacoes' },
      {
        $group: {
          _id: '$participacoes.campeaoId',
          partidas: { $sum: 1 },
          vitorias: { $sum: { $cond: [WON, 1, 0] } },
        },
      },
      { $match: { partidas: { $gte: 10 } } },
      { $set: { taxa: { $divide: ['$vitorias', '$partidas'] } } },
      { $sort: { taxa: -1, partidas: -1, _id: 1 } },
      { $limit: 1 },
      { $lookup: { from: 'campeoes', localField: '_id', foreignField: '_id', as: 'campeao' } },
      {
        $project: {
          _id: 0,
          campeao: { $first: '$campeao.nomeCampeao' },
          partidas: 1,
          vitorias: 1,
          taxaVitoria: { $round: [{ $multiply: ['$taxa', 100] }, 1] },
        },
      },
    ],
  },
  {
    titulo: 'Páginas de runas com caminho primário, secundário e runas',
    descricao:
      'PAGINA_RUNAS_CAMINHO e PAGINA_RUNAS_RUNA viraram campos da própria página (caminhos {} e runaIds []).',
    sql: `SELECT pr.nomepaginaruna, prim.nomecaminhoruna AS primario, sec.nomecaminhoruna AS secundario,
       (SELECT json_agg(r.nomeruna ORDER BY r.idruna) FROM pagina_runas_runa prr
        JOIN runa r ON r.idruna = prr.idruna WHERE prr.idpaginarunas = pr.idpaginarunas) AS runas
FROM pagina_runas pr
JOIN pagina_runas_caminho pcp ON pcp.idpaginarunas = pr.idpaginarunas AND pcp.tipo = 'PRIMARIA'
JOIN caminho_runa prim        ON prim.idcaminhoruna = pcp.idcaminhoruna
JOIN pagina_runas_caminho pcs ON pcs.idpaginarunas = pr.idpaginarunas AND pcs.tipo = 'SECUNDARIA'
JOIN caminho_runa sec         ON sec.idcaminhoruna = pcs.idcaminhoruna
ORDER BY pr.nomepaginaruna
LIMIT 3;`,
    colecao: 'paginasRunas',
    pipeline: [
      { $sort: { nomePaginaRuna: 1 } },
      { $limit: 3 },
      {
        $lookup: {
          from: 'caminhosRuna',
          localField: 'caminhos.primariaId',
          foreignField: '_id',
          as: 'primario',
        },
      },
      {
        $lookup: {
          from: 'caminhosRuna',
          localField: 'caminhos.secundariaId',
          foreignField: '_id',
          as: 'secundario',
        },
      },
      { $lookup: { from: 'runas', localField: 'runaIds', foreignField: '_id', as: 'runas' } },
      {
        $project: {
          _id: 0,
          nomePaginaRuna: 1,
          primario: { $first: '$primario.nomeCaminhoRuna' },
          secundario: { $first: '$secundario.nomeCaminhoRuna' },
          runas: { $sortArray: { input: '$runas', sortBy: { _id: 1 } } },
        },
      },
      { $set: { runas: '$runas.nomeRuna' } },
    ],
  },
  {
    titulo: 'Itens mais usados nas partidas',
    descricao:
      'PARTICIPACAO_ITEM virou o array itemIds dentro de cada participação: dois $unwind trazem um item por documento.',
    sql: `SELECT i.nomeitem, i.categoria, COUNT(*) AS vezes
FROM participacao_item pi
JOIN item i ON i.iditem = pi.iditem
GROUP BY i.iditem
ORDER BY vezes DESC, i.nomeitem
LIMIT 5;`,
    colecao: 'partidas',
    pipeline: [
      { $unwind: '$participacoes' },
      { $unwind: '$participacoes.itemIds' },
      { $group: { _id: '$participacoes.itemIds', vezes: { $sum: 1 } } },
      { $lookup: { from: 'itens', localField: '_id', foreignField: '_id', as: 'item' } },
      { $unwind: '$item' },
      { $sort: { vezes: -1, 'item.nomeItem': 1 } },
      { $limit: 5 },
      { $project: { _id: 0, nomeItem: '$item.nomeItem', categoria: '$item.categoria', vezes: 1 } },
    ],
  },
  {
    titulo: 'Partidas recentes com abates e ouro por equipe',
    descricao: 'Cartões da tela inicial: as 2 partidas mais recentes, com totais de cada time.',
    sql: `SELECT pt.idpartida, pt.datahora, m.nomemodojogo, pa.equipe,
       SUM(pa.kills) AS abates, SUM(pa.ouro) AS ouro
FROM partida pt
JOIN modo_jogo m     ON m.idmodojogo = pt.idmodojogo
JOIN participacao pa ON pa.idpartida = pt.idpartida
WHERE pt.idpartida IN (SELECT idpartida FROM partida ORDER BY datahora DESC, idpartida DESC LIMIT 2)
GROUP BY pt.idpartida, m.nomemodojogo, pa.equipe
ORDER BY pt.datahora DESC, pt.idpartida DESC, pa.equipe;`,
    colecao: 'partidas',
    pipeline: [
      { $sort: { dataHora: -1, _id: -1 } },
      { $limit: 2 },
      { $lookup: { from: 'modosJogo', localField: 'modoJogoId', foreignField: '_id', as: 'modo' } },
      { $unwind: '$participacoes' },
      {
        $group: {
          _id: { idPartida: '$_id', equipe: '$participacoes.equipe' },
          dataHora: { $first: '$dataHora' },
          modo: { $first: { $first: '$modo.nomeModoJogo' } },
          abates: { $sum: '$participacoes.kills' },
          ouro: { $sum: '$participacoes.ouro' },
        },
      },
      { $sort: { dataHora: -1, '_id.idPartida': -1, '_id.equipe': 1 } },
      {
        $project: {
          _id: 0,
          idPartida: '$_id.idPartida',
          equipe: '$_id.equipe',
          dataHora: 1,
          modo: 1,
          abates: 1,
          ouro: 1,
        },
      },
    ],
  },
];

// mongosh syntax, one stage per line, with unquoted keys where JavaScript allows them.
export function toMongosh(colecao, pipeline) {
  const stage = (s) =>
    JSON.stringify(s)
      .replace(/"([A-Za-z_$][\w$]*)":/g, '$1: ')
      .replace(/"([^"]+)":/g, "'$1': ")
      .replace(/"/g, "'")
      .replace(/,(?=\S)/g, ', ')
      .replace(/\{(?=\S)/g, '{ ')
      .replace(/(?<=\S)\}/g, ' }');
  return `db.${colecao}.aggregate([\n${pipeline.map((s) => `  ${stage(s)}`).join(',\n')}\n])`;
}

// --sql also runs each original SQL query on DATABASE_URL, to show both results side by side.
async function runSql() {
  const { default: pg } = await import('pg');
  const { readDatabaseUrl } = await import('./postgresUrl.js');
  pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (v) => v.replace(' ', 'T'));
  pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
  pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
  pg.types.setTypeParser(pg.types.builtins.INT8, Number);
  const pgClient = new pg.Client({ connectionString: readDatabaseUrl(), ssl: true });
  await pgClient.connect();
  try {
    const out = [];
    for (const b of buscas) out.push((await pgClient.query(b.sql)).rows);
    return out;
  } finally {
    await pgClient.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { client, db } = await connect(dbNameFromArgs());
  const sqlResults = process.argv.includes('--sql') ? await runSql() : null;
  const results = [];
  try {
    for (const [i, b] of buscas.entries()) {
      const rows = await db.collection(b.colecao).aggregate(b.pipeline).toArray();
      results.push({
        ...b,
        mongosh: toMongosh(b.colecao, b.pipeline),
        resultado: rows,
        ...(sqlResults && { resultadoSql: sqlResults[i] }),
      });
      console.log(`\n=== ${i + 1}. ${b.titulo} ===\n`);
      console.log(toMongosh(b.colecao, b.pipeline));
      console.log('\nResultado:');
      console.log(JSON.stringify(rows, null, 1));
      if (sqlResults)
        console.log('\nResultado no PostgreSQL:\n' + JSON.stringify(sqlResults[i], null, 1));
    }
    const out = process.argv.indexOf('--json');
    if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify(results, null, 1));
  } finally {
    await client.close();
  }
}
