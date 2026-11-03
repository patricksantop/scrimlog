import { pool } from '../db/pool.js';

// Players with their match count, wins and last match; optional case-insensitive nickname search.
export async function findAll(q) {
  const { rows } = await pool.query(
    `SELECT j.idjogador AS "id", j.nickname AS "nickname", j.nivel AS "level",
            COUNT(pa.idparticipacao)::int AS "matches",
            COUNT(pa.idparticipacao) FILTER (WHERE pa.equipe = pt.equipevencedora)::int AS "wins",
            MAX(pt.datahora) AS "lastPlayed"
     FROM jogador j
     LEFT JOIN participacao pa ON pa.idjogador = j.idjogador
     LEFT JOIN partida pt      ON pt.idpartida = pa.idpartida
     WHERE ($1::text IS NULL OR j.nickname ILIKE '%' || $1 || '%' ESCAPE '\\')
     GROUP BY j.idjogador
     ORDER BY "matches" DESC, j.nickname`,
    [q ?? null],
  );
  return rows;
}

export async function findById(playerId) {
  const { rows } = await pool.query(
    `SELECT j.idjogador AS "id", j.nickname AS "nickname", j.nivel AS "level"
     FROM jogador j
     WHERE j.idjogador = $1`,
    [playerId],
  );
  return rows[0] ?? null;
}

export async function findRanks(playerId) {
  const { rows } = await pool.query(
    `SELECT m.nomemodojogo AS "mode", pc.maiorelo AS "highestTier", pc.divisao AS "division",
            pc.mmr AS "mmr", pc.pdl AS "lp"
     FROM perfil_competitivo pc
     JOIN modo_jogo m ON m.idmodojogo = pc.idmodojogo
     WHERE pc.idjogador = $1
     ORDER BY m.idmodojogo`,
    [playerId],
  );
  return rows;
}

export async function findSummary(playerId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS "matches",
            COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora)::int AS "wins",
            COALESCE(SUM(pa.kills), 0)::int AS "kills",
            COALESCE(SUM(pa.deaths), 0)::int AS "deaths",
            COALESCE(SUM(pa.assists), 0)::int AS "assists"
     FROM participacao pa
     JOIN partida pt ON pt.idpartida = pa.idpartida
     WHERE pa.idjogador = $1`,
    [playerId],
  );
  return rows[0];
}

// Most played role; ties go to the role that comes first in TOP..SUPORTE order.
export async function findMainRole(playerId) {
  const { rows } = await pool.query(
    `SELECT pa.rota AS "role", COUNT(*)::int AS "count"
     FROM participacao pa
     WHERE pa.idjogador = $1
     GROUP BY pa.rota
     ORDER BY "count" DESC, array_position(ARRAY['TOP','JUNGLE','MID','ADC','SUPORTE'], pa.rota::text)
     LIMIT 1`,
    [playerId],
  );
  return rows[0] ?? null;
}

export async function findMastery(playerId) {
  const { rows } = await pool.query(
    `SELECT c.idcampeao AS "championId", c.nomecampeao AS "champion", ma.nivel AS "level",
            ma.pontuacao AS "points", ma.dataultimapartida AS "lastPlayed"
     FROM maestria ma
     JOIN campeao c ON c.idcampeao = ma.idcampeao
     WHERE ma.idjogador = $1
     ORDER BY ma.pontuacao DESC, c.nomecampeao`,
    [playerId],
  );
  return rows;
}

export async function findHistory(playerId, limit) {
  const { rows } = await pool.query(
    `SELECT pt.idpartida AS "matchId", pt.datahora AS "date", m.nomemodojogo AS "mode",
            c.idcampeao AS "championId", c.nomecampeao AS "champion",
            pa.rota AS "role", pa.equipe AS "team",
            pa.kills AS "kills", pa.deaths AS "deaths", pa.assists AS "assists",
            (pa.equipe = pt.equipevencedora) AS "won"
     FROM participacao pa
     JOIN partida pt  ON pt.idpartida = pa.idpartida
     JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
     JOIN campeao c   ON c.idcampeao = pa.idcampeao
     WHERE pa.idjogador = $1
     ORDER BY pt.datahora DESC, pt.idpartida DESC
     LIMIT $2`,
    [playerId, limit],
  );
  return rows;
}
