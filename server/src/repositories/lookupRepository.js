import { pool } from '../db/pool.js';

export async function findPlayers() {
  const { rows } = await pool.query(
    `SELECT j.idjogador AS "id", j.nickname AS "nickname"
     FROM jogador j
     ORDER BY j.nickname`,
  );
  return rows;
}

export async function findChampions() {
  const { rows } = await pool.query(
    `SELECT c.idcampeao AS "id", c.nomecampeao AS "name", c.classe AS "class"
     FROM campeao c
     ORDER BY c.nomecampeao`,
  );
  return rows;
}

export async function findItems() {
  const { rows } = await pool.query(
    `SELECT i.iditem AS "id", i.nomeitem AS "name", i.categoria AS "category", i.custo AS "cost"
     FROM item i
     ORDER BY i.nomeitem`,
  );
  return rows;
}

export async function findSpells() {
  const { rows } = await pool.query(
    `SELECT f.idfeitico AS "id", f.nomefeitico AS "name"
     FROM feitico f
     ORDER BY f.nomefeitico`,
  );
  return rows;
}

// Each rune page with its primary and secondary path names.
export async function findRunePages() {
  const { rows } = await pool.query(
    `SELECT pr.idpaginarunas AS "id", pr.nomepaginaruna AS "name",
            prim.nomecaminhoruna AS "primaryPath", sec.nomecaminhoruna AS "secondaryPath"
     FROM pagina_runas pr
     LEFT JOIN pagina_runas_caminho pcp ON pcp.idpaginarunas = pr.idpaginarunas AND pcp.tipo = 'PRIMARIA'
     LEFT JOIN caminho_runa prim        ON prim.idcaminhoruna = pcp.idcaminhoruna
     LEFT JOIN pagina_runas_caminho pcs ON pcs.idpaginarunas = pr.idpaginarunas AND pcs.tipo = 'SECUNDARIA'
     LEFT JOIN caminho_runa sec         ON sec.idcaminhoruna = pcs.idcaminhoruna
     ORDER BY pr.nomepaginaruna`,
  );
  return rows;
}

export async function findModes() {
  const { rows } = await pool.query(
    `SELECT m.idmodojogo AS "id", m.nomemodojogo AS "name", m.mapa AS "map"
     FROM modo_jogo m
     ORDER BY m.idmodojogo`,
  );
  return rows;
}

// Which of the given filter ids exist. A null id counts as present.
export async function filterIdsExist({ playerId, championId, modeId }) {
  const { rows } = await pool.query(
    `SELECT ($1::int IS NULL OR EXISTS (SELECT 1 FROM jogador WHERE idjogador = $1)) AS "player",
            ($2::int IS NULL OR EXISTS (SELECT 1 FROM campeao WHERE idcampeao = $2)) AS "champion",
            ($3::int IS NULL OR EXISTS (SELECT 1 FROM modo_jogo WHERE idmodojogo = $3)) AS "mode"`,
    [playerId ?? null, championId ?? null, modeId ?? null],
  );
  return rows[0];
}

// R1 (SPEC 7.2): which of the referenced ids exist, for every reference table in one round trip.
// Each table is still checked with its own WHERE id = ANY(...) subquery.
export async function findExistingReferences({
  modeIds,
  playerIds,
  championIds,
  itemIds,
  spellIds,
  runePageIds,
}) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COALESCE(json_agg(json_build_object('id', m.idmodojogo, 'name', m.nomemodojogo)), '[]')
        FROM modo_jogo m WHERE m.idmodojogo = ANY($1::int[])) AS "modes",
       (SELECT COALESCE(json_agg(json_build_object('id', j.idjogador, 'nickname', j.nickname)), '[]')
        FROM jogador j WHERE j.idjogador = ANY($2::int[])) AS "players",
       (SELECT COALESCE(json_agg(json_build_object('id', c.idcampeao, 'name', c.nomecampeao)), '[]')
        FROM campeao c WHERE c.idcampeao = ANY($3::int[])) AS "champions",
       (SELECT COALESCE(json_agg(json_build_object('id', i.iditem)), '[]')
        FROM item i WHERE i.iditem = ANY($4::int[])) AS "items",
       (SELECT COALESCE(json_agg(json_build_object('id', f.idfeitico)), '[]')
        FROM feitico f WHERE f.idfeitico = ANY($5::int[])) AS "spells",
       (SELECT COALESCE(json_agg(json_build_object('id', pr.idpaginarunas)), '[]')
        FROM pagina_runas pr WHERE pr.idpaginarunas = ANY($6::int[])) AS "runePages"`,
    [modeIds, playerIds, championIds, itemIds, spellIds, runePageIds],
  );
  return rows[0];
}
