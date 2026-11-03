import { pool } from '../db/pool.js';

// SPEC 6.1: one row per participation, every filter optional.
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
  const won = result === undefined ? null : result === 'win';
  const { rows } = await pool.query(
    `SELECT pa.idparticipacao AS "participationId", pt.idpartida AS "matchId",
            pt.datahora AS "date", m.nomemodojogo AS "mode",
            j.idjogador AS "playerId", j.nickname AS "nickname",
            c.idcampeao AS "championId", c.nomecampeao AS "champion",
            pa.rota AS "role", pa.equipe AS "team", pa.kills AS "kills", pa.deaths AS "deaths",
            pa.assists AS "assists", pa.ouro AS "gold", pa.danocausado AS "damage",
            (pa.equipe = pt.equipevencedora) AS "won",
            COUNT(*) OVER ()::int AS "total"
     FROM participacao pa
     JOIN partida pt  ON pt.idpartida = pa.idpartida
     JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
     JOIN jogador j   ON j.idjogador = pa.idjogador
     JOIN campeao c   ON c.idcampeao = pa.idcampeao
     WHERE ($1::int  IS NULL OR j.idjogador = $1)
       AND ($2::int  IS NULL OR c.idcampeao = $2)
       AND ($3::text IS NULL OR pa.rota = $3)
       AND ($4::int  IS NULL OR m.idmodojogo = $4)
       AND ($5::bool IS NULL OR (pa.equipe = pt.equipevencedora) = $5)
       AND ($6::date IS NULL OR pt.datahora >= $6)
       AND ($7::date IS NULL OR pt.datahora < $7::date + 1)
     ORDER BY pt.datahora DESC, pa.idparticipacao
     LIMIT $8 OFFSET $9`,
    [
      playerId ?? null,
      championId ?? null,
      role ?? null,
      modeId ?? null,
      won,
      from ?? null,
      to ?? null,
      limit,
      offset,
    ],
  );
  return rows;
}

// Same filters as search, count only. Used when a page past the end returns no rows.
export async function countSearch({ playerId, championId, role, modeId, result, from, to }) {
  const won = result === undefined ? null : result === 'win';
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS "total"
     FROM participacao pa
     JOIN partida pt ON pt.idpartida = pa.idpartida
     WHERE ($1::int  IS NULL OR pa.idjogador = $1)
       AND ($2::int  IS NULL OR pa.idcampeao = $2)
       AND ($3::text IS NULL OR pa.rota = $3)
       AND ($4::int  IS NULL OR pt.idmodojogo = $4)
       AND ($5::bool IS NULL OR (pa.equipe = pt.equipevencedora) = $5)
       AND ($6::date IS NULL OR pt.datahora >= $6)
       AND ($7::date IS NULL OR pt.datahora < $7::date + 1)`,
    [
      playerId ?? null,
      championId ?? null,
      role ?? null,
      modeId ?? null,
      won,
      from ?? null,
      to ?? null,
    ],
  );
  return rows[0].total;
}

// Latest matches with per-team totals and each team's highest-KDA player (one row per team).
export async function findRecent(limit) {
  const { rows } = await pool.query(
    `WITH recent AS (
       SELECT pt.idpartida, pt.datahora, pt.duracao, pt.equipevencedora, m.nomemodojogo
       FROM partida pt
       JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
       ORDER BY pt.datahora DESC, pt.idpartida DESC
       LIMIT $1
     ),
     team AS (
       SELECT pa.idpartida, pa.equipe, SUM(pa.kills)::int AS kills, SUM(pa.ouro)::int AS gold
       FROM participacao pa
       JOIN recent r ON r.idpartida = pa.idpartida
       GROUP BY pa.idpartida, pa.equipe
     ),
     star AS (
       SELECT DISTINCT ON (pa.idpartida, pa.equipe)
              pa.idpartida, pa.equipe, j.nickname, c.nomecampeao, pa.kills, pa.deaths, pa.assists
       FROM participacao pa
       JOIN recent r  ON r.idpartida = pa.idpartida
       JOIN jogador j ON j.idjogador = pa.idjogador
       JOIN campeao c ON c.idcampeao = pa.idcampeao
       ORDER BY pa.idpartida, pa.equipe,
                (pa.kills + pa.assists)::numeric / GREATEST(pa.deaths, 1) DESC,
                pa.kills DESC, pa.idparticipacao
     )
     SELECT r.idpartida AS "matchId", r.datahora AS "date", r.duracao AS "durationSec",
            r.nomemodojogo AS "mode", r.equipevencedora AS "winner",
            t.equipe AS "team", t.kills AS "teamKills", t.gold AS "teamGold",
            s.nickname AS "starNickname", s.nomecampeao AS "starChampion",
            s.kills AS "starKills", s.deaths AS "starDeaths", s.assists AS "starAssists"
     FROM recent r
     LEFT JOIN team t ON t.idpartida = r.idpartida
     LEFT JOIN star s ON s.idpartida = t.idpartida AND s.equipe = t.equipe
     ORDER BY r.datahora DESC, r.idpartida DESC, t.equipe`,
    [limit],
  );
  return rows;
}

export async function findById(matchId) {
  const { rows } = await pool.query(
    `SELECT pt.idpartida AS "matchId", pt.datahora AS "date", pt.duracao AS "durationSec",
            pt.equipevencedora AS "winner", m.nomemodojogo AS "modeName", m.mapa AS "modeMap"
     FROM partida pt
     JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
     WHERE pt.idpartida = $1`,
    [matchId],
  );
  return rows[0] ?? null;
}

// Participants of a match with build, spells and rune page. Each junction is aggregated in
// its own subquery, so items x spells x runes never multiply into a cartesian product.
export async function findParticipants(matchId) {
  const { rows } = await pool.query(
    `SELECT pa.idparticipacao AS "participationId", pa.equipe AS "team", pa.rota AS "role",
            j.idjogador AS "playerId", j.nickname AS "nickname",
            c.idcampeao AS "championId", c.nomecampeao AS "champion",
            pa.nivelfinal AS "finalLevel", pa.kills AS "kills", pa.deaths AS "deaths",
            pa.assists AS "assists", pa.ouro AS "gold", pa.danocausado AS "damage",
            COALESCE((
              SELECT json_agg(i.nomeitem ORDER BY i.iditem)
              FROM participacao_item pi
              JOIN item i ON i.iditem = pi.iditem
              WHERE pi.idparticipacao = pa.idparticipacao
            ), '[]'::json) AS "items",
            COALESCE((
              SELECT json_agg(f.nomefeitico ORDER BY pf.slot)
              FROM participacao_feitico pf
              JOIN feitico f ON f.idfeitico = pf.idfeitico
              WHERE pf.idparticipacao = pa.idparticipacao
            ), '[]'::json) AS "spells",
            (
              SELECT json_build_object(
                'name', pr.nomepaginaruna,
                'primaryPath', (
                  SELECT cr.nomecaminhoruna
                  FROM pagina_runas_caminho prc
                  JOIN caminho_runa cr ON cr.idcaminhoruna = prc.idcaminhoruna
                  WHERE prc.idpaginarunas = pr.idpaginarunas AND prc.tipo = 'PRIMARIA'),
                'secondaryPath', (
                  SELECT cr.nomecaminhoruna
                  FROM pagina_runas_caminho prc
                  JOIN caminho_runa cr ON cr.idcaminhoruna = prc.idcaminhoruna
                  WHERE prc.idpaginarunas = pr.idpaginarunas AND prc.tipo = 'SECUNDARIA'),
                'runes', COALESCE((
                  SELECT json_agg(r.nomeruna ORDER BY r.idruna)
                  FROM pagina_runas_runa prr
                  JOIN runa r ON r.idruna = prr.idruna
                  WHERE prr.idpaginarunas = pr.idpaginarunas), '[]'::json))
              FROM participacao_pagina_runas ppr
              JOIN pagina_runas pr ON pr.idpaginarunas = ppr.idpaginarunas
              WHERE ppr.idparticipacao = pa.idparticipacao
            ) AS "runePage"
     FROM participacao pa
     JOIN jogador j ON j.idjogador = pa.idjogador
     JOIN campeao c ON c.idcampeao = pa.idcampeao
     WHERE pa.idpartida = $1
     ORDER BY pa.equipe, array_position(ARRAY['TOP','JUNGLE','MID','ADC','SUPORTE'], pa.rota::text)`,
    [matchId],
  );
  return rows;
}
