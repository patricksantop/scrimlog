// npm run db:migrate-from-postgres: copies the whole PostgreSQL database (DATABASE_URL) into
// MongoDB (MONGODB_URI), turning the 18 tables into the 10 collections of db/mongo/schema.js.
//
//   node db/mongo/migrate-from-postgres.js [--db <name>] [--seed-only]
//
// --db        target database (default: MONGODB_DB from .env)
// --seed-only copy only matches 1-310 (the original BD I rows + the seed), as the tests expect
//
// The target collections are dropped and loaded again, so the script can run any number of
// times. At the end it compares every table's row count with what landed in MongoDB.
import pg from 'pg';
import { readDatabaseUrl } from './postgresUrl.js';
import { connect, dbNameFromArgs } from './connection.js';
import { collections } from './schema.js';
import { setup } from './setup.js';

const SEED_LAST_MATCH_ID = 310;
const seedOnly = process.argv.includes('--seed-only');

// TIMESTAMP and DATE have no time zone in the source: keep them as text, then store them as
// BSON dates at UTC with the same wall-clock value (2026-01-15 20:30 -> 2026-01-15T20:30Z).
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, (v) => v);
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
const toDate = (text) => new Date(`${text.replace(' ', 'T')}Z`);

const groupBy = (rows, key) => {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row[key])) map.set(row[key], []);
    map.get(row[key]).push(row);
  }
  return map;
};

const pgClient = new pg.Client({ connectionString: readDatabaseUrl(), ssl: true });
const { client: mongo, db } = await connect(dbNameFromArgs());
const q = async (sql) => (await pgClient.query(sql)).rows;

try {
  await pgClient.connect();
  console.log(
    `PostgreSQL -> MongoDB database "${db.databaseName}"${seedOnly ? ' (seed only)' : ''}\n`,
  );

  // ---- Read every table ----
  const t = {
    jogador: await q('SELECT * FROM jogador ORDER BY idjogador'),
    maestria: await q('SELECT * FROM maestria ORDER BY idjogador, idcampeao'),
    perfil: await q('SELECT * FROM perfil_competitivo ORDER BY idjogador, idmodojogo'),
    campeao: await q('SELECT * FROM campeao ORDER BY idcampeao'),
    habilidade: await q('SELECT * FROM habilidade ORDER BY idhabilidade'),
    modo: await q('SELECT * FROM modo_jogo ORDER BY idmodojogo'),
    item: await q('SELECT * FROM item ORDER BY iditem'),
    feitico: await q('SELECT * FROM feitico ORDER BY idfeitico'),
    runa: await q('SELECT * FROM runa ORDER BY idruna'),
    caminho: await q('SELECT * FROM caminho_runa ORDER BY idcaminhoruna'),
    pagina: await q('SELECT * FROM pagina_runas ORDER BY idpaginarunas'),
    paginaCaminho: await q('SELECT * FROM pagina_runas_caminho ORDER BY idpaginarunas, tipo'),
    paginaRuna: await q('SELECT * FROM pagina_runas_runa ORDER BY idpaginarunas, idruna'),
    partida: await q(
      `SELECT * FROM partida ${seedOnly ? `WHERE idpartida <= ${SEED_LAST_MATCH_ID}` : ''} ORDER BY idpartida`,
    ),
    participacao: await q(
      `SELECT * FROM participacao ${seedOnly ? `WHERE idpartida <= ${SEED_LAST_MATCH_ID}` : ''} ORDER BY idparticipacao`,
    ),
    partItem: await q('SELECT * FROM participacao_item ORDER BY idparticipacao, iditem'),
    partFeitico: await q('SELECT * FROM participacao_feitico ORDER BY idparticipacao, slot'),
    partPagina: await q('SELECT * FROM participacao_pagina_runas ORDER BY idparticipacao'),
  };

  // ---- Build the documents ----
  const maestriasOf = groupBy(t.maestria, 'idjogador');
  const perfisOf = groupBy(t.perfil, 'idjogador');
  const jogadores = t.jogador.map((j) => ({
    _id: j.idjogador,
    nickname: j.nickname,
    nivel: j.nivel,
    maestrias: (maestriasOf.get(j.idjogador) ?? []).map((m) => ({
      campeaoId: m.idcampeao,
      nivel: m.nivel,
      pontuacao: m.pontuacao,
      dataUltimaPartida: toDate(`${m.dataultimapartida}T00:00:00`),
    })),
    perfisCompetitivos: (perfisOf.get(j.idjogador) ?? []).map((p) => ({
      modoJogoId: p.idmodojogo,
      MMR: p.mmr,
      PDL: p.pdl,
      maiorElo: p.maiorelo,
      divisao: p.divisao,
    })),
  }));

  const habilidadesOf = groupBy(t.habilidade, 'idcampeao');
  const campeoes = t.campeao.map((c) => ({
    _id: c.idcampeao,
    nomeCampeao: c.nomecampeao,
    classe: c.classe,
    funcao: c.funcao,
    dificuldade: c.dificuldade,
    tipoRecurso: c.tiporecurso,
    habilidades: (habilidadesOf.get(c.idcampeao) ?? []).map((h) => ({
      idHabilidade: h.idhabilidade,
      tipoHabilidade: h.tipohabilidade,
      nomeHabilidade: h.nomehabilidade,
      descricao: h.descricao,
      danoBase: h.danobase,
      tempoRecarga: h.temporecarga,
      custoRecurso: h.custorecurso,
    })),
  }));

  const modosJogo = t.modo.map((m) => ({
    _id: m.idmodojogo,
    nomeModoJogo: m.nomemodojogo,
    mapa: m.mapa,
    tipoCompetitivo: m.tipocompetitivo,
  }));
  const itens = t.item.map((i) => ({
    _id: i.iditem,
    nomeItem: i.nomeitem,
    categoria: i.categoria,
    custo: i.custo,
  }));
  const feiticos = t.feitico.map((f) => ({
    _id: f.idfeitico,
    nomeFeitico: f.nomefeitico,
    tempoRecarga: f.temporecarga,
  }));
  const runas = t.runa.map((r) => ({ _id: r.idruna, nomeRuna: r.nomeruna, efeito: r.efeito }));
  const caminhosRuna = t.caminho.map((c) => ({
    _id: c.idcaminhoruna,
    nomeCaminhoRuna: c.nomecaminhoruna,
  }));

  const caminhosOf = groupBy(t.paginaCaminho, 'idpaginarunas');
  const runasOf = groupBy(t.paginaRuna, 'idpaginarunas');
  const paginasRunas = t.pagina.map((p) => {
    const paths = caminhosOf.get(p.idpaginarunas) ?? [];
    const pathOf = (tipo) => {
      const found = paths.filter((c) => c.tipo === tipo);
      if (found.length !== 1)
        throw new Error(`Rune page ${p.idpaginarunas} has ${found.length} ${tipo} paths`);
      return found[0].idcaminhoruna;
    };
    return {
      _id: p.idpaginarunas,
      nomePaginaRuna: p.nomepaginaruna,
      caminhos: { primariaId: pathOf('PRIMARIA'), secundariaId: pathOf('SECUNDARIA') },
      runaIds: (runasOf.get(p.idpaginarunas) ?? []).map((r) => r.idruna),
    };
  });

  const itemsOf = groupBy(t.partItem, 'idparticipacao');
  const feiticosOf = groupBy(t.partFeitico, 'idparticipacao');
  const paginaOf = groupBy(t.partPagina, 'idparticipacao');
  const participacoesOf = groupBy(t.participacao, 'idpartida');
  const partidas = t.partida.map((m) => ({
    _id: m.idpartida,
    dataHora: toDate(m.datahora),
    duracao: m.duracao,
    equipeVencedora: m.equipevencedora,
    modoJogoId: m.idmodojogo,
    participacoes: (participacoesOf.get(m.idpartida) ?? []).map((p) => {
      const pagina = paginaOf.get(p.idparticipacao) ?? [];
      if (pagina.length !== 1)
        throw new Error(`Participation ${p.idparticipacao} has ${pagina.length} rune pages`);
      return {
        idParticipacao: p.idparticipacao,
        jogadorId: p.idjogador,
        campeaoId: p.idcampeao,
        equipe: p.equipe,
        rota: p.rota,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        ouro: p.ouro,
        danoCausado: p.danocausado,
        nivelFinal: p.nivelfinal,
        itemIds: (itemsOf.get(p.idparticipacao) ?? []).map((i) => i.iditem),
        feiticos: (feiticosOf.get(p.idparticipacao) ?? []).map((f) => ({
          slot: f.slot,
          feiticoId: f.idfeitico,
        })),
        paginaRunasId: pagina[0].idpaginarunas,
      };
    }),
  }));

  const maxOf = (rows, key) => rows.reduce((max, r) => Math.max(max, r[key]), 0);
  // The counters continue from the highest id in the SOURCE, so ids never repeat.
  const [{ max: lastMatch }] = await q(
    'SELECT COALESCE(MAX(idpartida), 0)::int AS max FROM partida',
  );
  const [{ max: lastPart }] = await q(
    'SELECT COALESCE(MAX(idparticipacao), 0)::int AS max FROM participacao',
  );
  const contadores = [
    { _id: 'partidas', seq: Math.max(lastMatch, maxOf(t.partida, 'idpartida')) },
    { _id: 'participacoes', seq: Math.max(lastPart, maxOf(t.participacao, 'idparticipacao')) },
  ];

  // ---- Write: drop, recreate with validators and indexes, insert ----
  const docs = {
    jogadores,
    campeoes,
    modosJogo,
    itens,
    feiticos,
    runas,
    caminhosRuna,
    paginasRunas,
    partidas,
    contadores,
  };
  for (const name of Object.keys(collections))
    await db
      .collection(name)
      .drop()
      .catch(() => {});
  await setup(db);
  for (const [name, list] of Object.entries(docs)) {
    if (list.length > 0) await db.collection(name).insertMany(list, { ordered: true });
  }

  // ---- Verify: every source row must be somewhere in MongoDB ----
  const count = (name) => db.collection(name).countDocuments();
  const sumArray = async (name, path) => {
    const [r] = await db
      .collection(name)
      .aggregate([
        { $project: { n: { $size: `$${path}` } } },
        { $group: { _id: null, n: { $sum: '$n' } } },
      ])
      .toArray();
    return r?.n ?? 0;
  };
  const sumNested = async (path) => {
    const [r] = await db
      .collection('partidas')
      .aggregate([
        { $unwind: '$participacoes' },
        { $group: { _id: null, n: { $sum: { $size: `$participacoes.${path}` } } } },
      ])
      .toArray();
    return r?.n ?? 0;
  };
  const participacoesInMongo = await sumArray('partidas', 'participacoes');
  const keptIds = new Set(t.participacao.map((p) => p.idparticipacao));
  const kept = (rows) => rows.filter((r) => keptIds.has(r.idparticipacao)).length;

  const checks = [
    ['JOGADOR', t.jogador.length, 'jogadores', await count('jogadores')],
    [
      'MAESTRIA',
      t.maestria.length,
      'jogadores.maestrias[]',
      await sumArray('jogadores', 'maestrias'),
    ],
    [
      'PERFIL_COMPETITIVO',
      t.perfil.length,
      'jogadores.perfisCompetitivos[]',
      await sumArray('jogadores', 'perfisCompetitivos'),
    ],
    ['CAMPEAO', t.campeao.length, 'campeoes', await count('campeoes')],
    [
      'HABILIDADE',
      t.habilidade.length,
      'campeoes.habilidades[]',
      await sumArray('campeoes', 'habilidades'),
    ],
    ['MODO_JOGO', t.modo.length, 'modosJogo', await count('modosJogo')],
    ['ITEM', t.item.length, 'itens', await count('itens')],
    ['FEITICO', t.feitico.length, 'feiticos', await count('feiticos')],
    ['RUNA', t.runa.length, 'runas', await count('runas')],
    ['CAMINHO_RUNA', t.caminho.length, 'caminhosRuna', await count('caminhosRuna')],
    ['PAGINA_RUNAS', t.pagina.length, 'paginasRunas', await count('paginasRunas')],
    [
      'PAGINA_RUNAS_CAMINHO',
      t.paginaCaminho.length,
      'paginasRunas.caminhos{} (x2)',
      2 * (await count('paginasRunas')),
    ],
    [
      'PAGINA_RUNAS_RUNA',
      t.paginaRuna.length,
      'paginasRunas.runaIds[]',
      await sumArray('paginasRunas', 'runaIds'),
    ],
    ['PARTIDA', t.partida.length, 'partidas', await count('partidas')],
    ['PARTICIPACAO', t.participacao.length, 'partidas.participacoes[]', participacoesInMongo],
    [
      'PARTICIPACAO_ITEM',
      kept(t.partItem),
      'participacoes[].itemIds[]',
      await sumNested('itemIds'),
    ],
    [
      'PARTICIPACAO_FEITICO',
      kept(t.partFeitico),
      'participacoes[].feiticos[]',
      await sumNested('feiticos'),
    ],
    [
      'PARTICIPACAO_PAGINA_RUNAS',
      kept(t.partPagina),
      'participacoes[].paginaRunasId',
      participacoesInMongo,
    ],
  ];
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`\n${pad('PostgreSQL', 27)}${pad('rows', 7)}${pad('MongoDB', 33)}items`);
  let ok = true;
  for (const [table, rows, target, items] of checks) {
    const same = rows === items;
    ok &&= same;
    console.log(
      `${pad(table, 27)}${pad(rows, 7)}${pad(target, 33)}${items}${same ? '' : '   <-- MISMATCH'}`,
    );
  }
  console.log(`\ncontadores: ${contadores.map((c) => `${c._id}=${c.seq}`).join(', ')}`);
  if (!ok) throw new Error('Row counts differ');
  console.log('Migration finished: every row is in MongoDB.');
} catch (err) {
  console.error('Migration failed:', err.message);
  process.exitCode = 1;
} finally {
  await pgClient.end().catch(() => {});
  await mongo.close();
}
