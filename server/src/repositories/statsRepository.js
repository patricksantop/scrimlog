import { pool } from '../db/pool.js';

// Best overall KDA among players with at least minMatches matches.
export async function findTopKda(minMatches) {
  const { rows } = await pool.query(
    `SELECT j.idjogador AS "id", j.nickname AS "nickname",
            COUNT(*)::int AS "matches",
            ROUND(SUM(pa.kills + pa.assists)::numeric / GREATEST(SUM(pa.deaths), 1), 2)::float AS "kda"
     FROM participacao pa
     JOIN jogador j ON j.idjogador = pa.idjogador
     GROUP BY j.idjogador
     HAVING COUNT(*) >= $1
     ORDER BY SUM(pa.kills + pa.assists)::numeric / GREATEST(SUM(pa.deaths), 1) DESC, j.idjogador
     LIMIT 1`,
    [minMatches],
  );
  return rows[0] ?? null;
}

// Highest win rate among champions with at least minMatches matches.
export async function findBestChampion(minMatches) {
  const { rows } = await pool.query(
    `SELECT c.idcampeao AS "id", c.nomecampeao AS "name",
            COUNT(*)::int AS "matches",
            COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora)::int AS "wins"
     FROM participacao pa
     JOIN partida pt ON pt.idpartida = pa.idpartida
     JOIN campeao c  ON c.idcampeao = pa.idcampeao
     GROUP BY c.idcampeao
     HAVING COUNT(*) >= $1
     ORDER BY COUNT(*) FILTER (WHERE pa.equipe = pt.equipevencedora)::numeric / COUNT(*) DESC,
              COUNT(*) DESC, c.idcampeao
     LIMIT 1`,
    [minMatches],
  );
  return rows[0] ?? null;
}

export async function findMostMatches() {
  const { rows } = await pool.query(
    `SELECT j.idjogador AS "id", j.nickname AS "nickname", COUNT(*)::int AS "matches"
     FROM participacao pa
     JOIN jogador j ON j.idjogador = pa.idjogador
     GROUP BY j.idjogador
     ORDER BY COUNT(*) DESC, j.idjogador
     LIMIT 1`,
  );
  return rows[0] ?? null;
}
