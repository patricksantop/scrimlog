// npm run db:seed: adds realistic 5v5 matches on top of the original lol_database rows.
// Deterministic (mulberry32, seed 2026) and re-runnable: generated rows are replaced, original
// rows (matches 1-10, players 1-10, champions 1-10) are never touched.
import '../server/src/loadEnv.js';
import pg from 'pg';

const SEED = 2026;
const MATCH_COUNT = 300;
const ORIGINAL_MAX_ID = 10;

const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
const TEAMS = ['AZUL', 'VERMELHO'];

// ---------- PRNG helpers ----------

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(SEED);
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
const uniform = (min, max) => min + rand() * (max - min);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// entries: [[value, weight], ...]
function weighted(entries) {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rand() * total;
  for (const [value, w] of entries) {
    r -= w;
    if (r < 0) return value;
  }
  return entries[entries.length - 1][0];
}

// ---------- Reference data the seed builds on ----------

// Original champions 1-10 with the roles they are played in.
const ORIGINAL_CHAMPION_ROLES = {
  1: ['MID'],
  2: ['MID', 'TOP'],
  3: ['JUNGLE'],
  4: ['ADC'],
  5: ['SUPORTE'],
  6: ['TOP'],
  7: ['MID', 'SUPORTE'],
  8: ['MID'],
  9: ['TOP'],
  10: ['ADC'],
};
const ORIGINAL_CHAMPION_CLASS = {
  1: 'Mago',
  2: 'Lutador',
  3: 'Lutador',
  4: 'Atirador',
  5: 'Suporte',
  6: 'Lutador',
  7: 'Mago',
  8: 'Assassino',
  9: 'Tanque',
  10: 'Atirador',
};

// New champions 11-40: [name, classe, funcao, dificuldade, tipoRecurso, roles]
const NEW_CHAMPIONS = [
  ['Ornn', 'Tanque', 'Controle', 'MEDIA', 'Mana', ['TOP']],
  ['Sett', 'Lutador', 'Dano Fisico', 'FACIL', 'Furia', ['TOP']],
  ['Camille', 'Lutador', 'Dano Fisico', 'DIFICIL', 'Mana', ['TOP']],
  ['Jax', 'Lutador', 'Dano Fisico', 'MEDIA', 'Mana', ['TOP', 'JUNGLE']],
  ['Shen', 'Tanque', 'Controle', 'MEDIA', 'Energia', ['TOP']],
  ['Renekton', 'Lutador', 'Dano Fisico', 'MEDIA', 'Furia', ['TOP']],
  ['Vi', 'Lutador', 'Dano Fisico', 'MEDIA', 'Mana', ['JUNGLE']],
  ['Elise', 'Mago', 'Dano Magico', 'DIFICIL', 'Mana', ['JUNGLE']],
  ['Hecarim', 'Lutador', 'Dano Fisico', 'MEDIA', 'Mana', ['JUNGLE']],
  ['Jarvan IV', 'Tanque', 'Controle', 'MEDIA', 'Mana', ['JUNGLE']],
  ['Graves', 'Atirador', 'Dano Fisico', 'MEDIA', 'Mana', ['JUNGLE', 'TOP']],
  ['Sejuani', 'Tanque', 'Controle', 'MEDIA', 'Mana', ['JUNGLE']],
  ['Orianna', 'Mago', 'Dano Magico', 'DIFICIL', 'Mana', ['MID']],
  ['Syndra', 'Mago', 'Dano Magico', 'DIFICIL', 'Mana', ['MID']],
  ['Viktor', 'Mago', 'Dano Magico', 'MEDIA', 'Mana', ['MID']],
  ['Akali', 'Assassino', 'Dano Magico', 'DIFICIL', 'Energia', ['MID', 'TOP']],
  ['LeBlanc', 'Assassino', 'Dano Magico', 'DIFICIL', 'Mana', ['MID']],
  ['Azir', 'Mago', 'Dano Magico', 'DIFICIL', 'Mana', ['MID']],
  ['Ezreal', 'Atirador', 'Dano Fisico', 'DIFICIL', 'Mana', ['ADC']],
  ['Caitlyn', 'Atirador', 'Dano Fisico', 'FACIL', 'Mana', ['ADC']],
  ['Xayah', 'Atirador', 'Dano Fisico', 'MEDIA', 'Mana', ['ADC']],
  ['Aphelios', 'Atirador', 'Dano Fisico', 'DIFICIL', 'Mana', ['ADC']],
  ['Varus', 'Atirador', 'Dano Fisico', 'MEDIA', 'Mana', ['ADC']],
  ['Miss Fortune', 'Atirador', 'Dano Fisico', 'FACIL', 'Mana', ['ADC']],
  ['Nautilus', 'Tanque', 'Controle', 'MEDIA', 'Mana', ['SUPORTE']],
  ['Leona', 'Tanque', 'Controle', 'FACIL', 'Mana', ['SUPORTE']],
  ['Lulu', 'Suporte', 'Controle', 'MEDIA', 'Mana', ['SUPORTE']],
  ['Nami', 'Suporte', 'Controle', 'MEDIA', 'Mana', ['SUPORTE']],
  ['Rakan', 'Suporte', 'Controle', 'MEDIA', 'Mana', ['SUPORTE']],
  ['Braum', 'Tanque', 'Controle', 'MEDIA', 'Mana', ['SUPORTE']],
];

// Original players 1-10, main role taken from their original participations.
const ORIGINAL_PLAYER_ROLES = {
  1: 'MID',
  2: 'MID',
  3: 'JUNGLE',
  4: 'MID',
  5: 'JUNGLE',
  6: 'ADC',
  7: 'ADC',
  8: 'SUPORTE',
  9: 'SUPORTE',
  10: 'TOP',
};

// New players 11-50 by main role, so every role ends up with 10 mains.
const NEW_PLAYERS_BY_ROLE = {
  TOP: [
    'IronWall',
    'Tormenta',
    'Bastiao',
    'Rochedo',
    'Kraken',
    'Titanio',
    'Vulcano',
    'Granito',
    'Ariete',
  ],
  JUNGLE: ['Sombra', 'Lince', 'Caipora', 'Corvo', 'Neblina', 'Jaguar', 'Raposa', 'Saci'],
  MID: ['Arcano', 'Cometa', 'Zenite', 'Orion', 'Faisca', 'Prisma', 'Eclipse'],
  ADC: ['Flecha', 'Gatilho', 'Mira', 'Vespa', 'Falcao', 'Disparo', 'Atlas', 'Cinza'],
  SUPORTE: ['Escudo', 'Aurora', 'Guardiao', 'Farol', 'Ancora', 'Brisa', 'Lotus', 'Abrigo'],
};

// Mode id -> weight. Ranked Solo/Duo, Flex and Clash dominate.
const MODE_WEIGHTS = [
  [1, 34],
  [2, 18],
  [6, 16],
  [3, 10],
  [5, 8],
  [4, 5],
  [9, 3],
  [7, 2],
  [8, 2],
  [10, 2],
];
const ARAM = 5;
const KILL_FACTOR = { 5: 2.0, 9: 1.8, 8: 1.5, 10: 1.2 };

// Item ids by class: core items first, then situational ones.
const ITEMS_BY_CLASS = {
  Atirador: { core: [1, 8, 6], extra: [5, 3, 4] },
  Mago: { core: [2, 9, 6], extra: [7, 10, 3] },
  Assassino: { core: [1, 5, 6], extra: [8, 3, 2] },
  Lutador: { core: [5, 3, 6], extra: [4, 1, 8] },
  Tanque: { core: [4, 3, 6], extra: [5, 7, 10] },
  Suporte: { core: [7, 10, 6], extra: [9, 4, 3] },
};

// Spell ids: 1 Flash, 2 Ignite, 3 Teleport, 4 Heal, 5 Barrier, 6 Exhaust, 7 Ghost, 8 Cleanse, 9 Smite.
const FLASH = 1;
const GHOST = 7;
const SMITE = 9;
const SECOND_SPELL_BY_ROLE = {
  TOP: [
    [3, 50],
    [2, 25],
    [7, 15],
    [6, 10],
  ],
  MID: [
    [2, 40],
    [3, 35],
    [5, 15],
    [8, 10],
  ],
  ADC: [
    [4, 65],
    [5, 20],
    [8, 15],
  ],
  SUPORTE: [
    [6, 40],
    [2, 35],
    [4, 25],
  ],
};

// Rune page ids: 1 Assassino AP, 2 Tank Suporte, 3 ADC Agressivo, 4 Mago Burst, 5 Lutador Sustain,
// 6 Jungle Ganks, 7 Suporte Utilidade, 8 Top Split Push, 9 Mid Poke, 10 ADC Hipercarregado.
function runePageFor(role, classe) {
  switch (role) {
    case 'TOP':
      return classe === 'Tanque'
        ? weighted([
            [5, 1],
            [2, 1],
          ])
        : weighted([
            [8, 3],
            [5, 2],
          ]);
    case 'JUNGLE':
      return weighted([
        [6, 3],
        [5, 1],
      ]);
    case 'MID':
      if (classe === 'Assassino')
        return weighted([
          [1, 3],
          [4, 1],
        ]);
      if (classe === 'Lutador')
        return weighted([
          [5, 1],
          [3, 1],
        ]);
      return weighted([
        [4, 2],
        [9, 2],
      ]);
    case 'ADC':
      return weighted([
        [3, 1],
        [10, 1],
      ]);
    default:
      return classe === 'Tanque'
        ? 2
        : weighted([
            [7, 3],
            [2, 1],
          ]);
  }
}

const ROLE_KILL_WEIGHT = { TOP: 1.0, JUNGLE: 1.1, MID: 1.4, ADC: 1.5, SUPORTE: 0.35 };
const ROLE_DEATH_WEIGHT = { TOP: 1.1, JUNGLE: 1.0, MID: 1.0, ADC: 1.0, SUPORTE: 1.1 };
const ROLE_KILL_PARTICIPATION = {
  TOP: [0.3, 0.55],
  JUNGLE: [0.45, 0.75],
  MID: [0.35, 0.6],
  ADC: [0.35, 0.6],
  SUPORTE: [0.55, 0.85],
};
const ROLE_GOLD_PER_MIN = { TOP: 390, JUNGLE: 360, MID: 410, ADC: 420, SUPORTE: 260 };
const ROLE_DAMAGE_PER_MIN = { TOP: 600, JUNGLE: 450, MID: 750, ADC: 780, SUPORTE: 260 };

// ---------- Build the generated world ----------

const champions = [];
for (const [id, roles] of Object.entries(ORIGINAL_CHAMPION_ROLES)) {
  champions.push({ id: Number(id), classe: ORIGINAL_CHAMPION_CLASS[id], roles });
}
NEW_CHAMPIONS.forEach(([name, classe, funcao, dificuldade, tipoRecurso, roles], i) => {
  champions.push({
    id: ORIGINAL_MAX_ID + 1 + i,
    name,
    classe,
    funcao,
    dificuldade,
    tipoRecurso,
    roles,
  });
});
const championById = new Map(champions.map((c) => [c.id, c]));
const championsByRole = Object.fromEntries(
  ROLES.map((role) => [role, champions.filter((c) => c.roles.includes(role)).map((c) => c.id)]),
);

const players = [];
for (const [id, mainRole] of Object.entries(ORIGINAL_PLAYER_ROLES)) {
  players.push({ id: Number(id), mainRole });
}
let nextPlayerId = ORIGINAL_MAX_ID + 1;
for (const role of ROLES) {
  for (const nickname of NEW_PLAYERS_BY_ROLE[role]) {
    players.push({ id: nextPlayerId++, nickname, mainRole: role, nivel: randInt(30, 450) });
  }
}
for (const p of players) {
  p.activity = uniform(0.5, 2.0);
  p.pool = shuffle(championsByRole[p.mainRole]).slice(0, randInt(3, 5));
}

function pickPlayer(role, used) {
  const free = players.filter((p) => !used.has(p.id));
  const mains = free.filter((p) => p.mainRole === role);
  const candidates = mains.length > 0 && rand() < 0.75 ? mains : free;
  return weighted(candidates.map((p) => [p, p.activity]));
}

function pickChampion(player, role, used) {
  const isFree = (id) => !used.has(id);
  if (player.mainRole === role && rand() < 0.65) {
    const fromPool = player.pool.filter(isFree);
    if (fromPool.length > 0) return pick(fromPool);
  }
  const forRole = championsByRole[role].filter(isFree);
  if (forRole.length > 0) return pick(forRole);
  return pick(champions.map((c) => c.id).filter(isFree));
}

// Spreads `total` units across slots in proportion to (noisy) weights.
function distribute(total, weights) {
  const noisy = weights.map((w) => w * uniform(0.5, 1.5));
  const counts = weights.map(() => 0);
  for (let i = 0; i < total; i++) {
    counts[weighted(noisy.map((w, idx) => [idx, w]))]++;
  }
  return counts;
}

function pickItems(classe, role, minutes) {
  const set = ITEMS_BY_CLASS[role === 'SUPORTE' ? 'Suporte' : classe];
  const count = Math.min(6, Math.max(3, Math.round(2 + minutes / 9 + uniform(-1, 1))));
  return [...shuffle(set.core), ...shuffle(set.extra)].slice(0, count);
}

function pickSpells(role) {
  if (role === 'JUNGLE') return [FLASH, SMITE];
  const second = weighted(SECOND_SPELL_BY_ROLE[role]);
  const first = rand() < 0.95 || second === GHOST ? FLASH : GHOST;
  return [first, second];
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function randomDateTime() {
  const start = Date.UTC(2026, 0, 1);
  const days = 304; // 2026-01-01 .. 2026-10-31
  const d = new Date(start + randInt(0, days - 1) * 86400000);
  const hour = weighted([
    [14, 1],
    [15, 1],
    [16, 2],
    [17, 2],
    [18, 3],
    [19, 4],
    [20, 5],
    [21, 5],
    [22, 4],
    [23, 2],
  ]);
  const minute = randInt(0, 59);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(hour)}:${pad(minute)}:00`;
}

function generateMatch(dateTime) {
  const modeId = weighted(MODE_WEIGHTS);
  const duration = modeId === ARAM ? randInt(900, 1500) : randInt(1200, 2700);
  const minutes = duration / 60;
  const winner = pick(TEAMS);
  const killFactor = KILL_FACTOR[modeId] ?? 1;

  const winnerKills = Math.round(minutes * uniform(0.55, 1.0) * killFactor);
  const loserKills = Math.round(winnerKills * uniform(0.35, 0.9));
  const teamKills = {
    [winner]: winnerKills,
    [winner === 'AZUL' ? 'VERMELHO' : 'AZUL']: loserKills,
  };

  const usedPlayers = new Set();
  const usedChampions = new Set();
  const participants = [];

  for (const team of TEAMS) {
    const won = team === winner;
    const enemyKills = teamKills[team === 'AZUL' ? 'VERMELHO' : 'AZUL'];
    const kills = distribute(
      teamKills[team],
      ROLES.map((r) => ROLE_KILL_WEIGHT[r]),
    );
    const deaths = distribute(
      enemyKills,
      ROLES.map((r) => ROLE_DEATH_WEIGHT[r]),
    );

    ROLES.forEach((role, i) => {
      const player = pickPlayer(role, usedPlayers);
      usedPlayers.add(player.id);
      const championId = pickChampion(player, role, usedChampions);
      usedChampions.add(championId);
      const { classe } = championById.get(championId);

      const k = kills[i];
      const [kpMin, kpMax] = ROLE_KILL_PARTICIPATION[role];
      const assists = Math.round((teamKills[team] - k) * uniform(kpMin, kpMax));
      const resultFactor = won ? 1.06 : 0.95;
      const gold =
        Math.round(
          ((500 + minutes * ROLE_GOLD_PER_MIN[role] * uniform(0.9, 1.1) + k * 300 + assists * 90) *
            resultFactor) /
            10,
        ) * 10;
      const damage = Math.round(
        minutes * ROLE_DAMAGE_PER_MIN[role] * uniform(0.75, 1.25) * (won ? 1.05 : 0.95) + k * 400,
      );
      const levelRate = modeId === ARAM ? 0.8 : 0.55;
      const levelPenalty = role === 'SUPORTE' ? 2 : role === 'JUNGLE' ? 1 : 0;
      const finalLevel = Math.min(
        18,
        Math.max(6, Math.round(1 + minutes * levelRate - levelPenalty + uniform(-1, 1))),
      );

      participants.push({
        team,
        role,
        playerId: player.id,
        championId,
        kills: k,
        deaths: deaths[i],
        assists,
        gold,
        damage,
        finalLevel,
        itemIds: pickItems(classe, role, minutes),
        spellIds: pickSpells(role),
        runePageId: runePageFor(role, classe),
      });
    });
  }

  return { dateTime, duration, winner, modeId, participants };
}

function tierFor(mmr) {
  if (mmr >= 3000) return 'DESAFIANTE';
  if (mmr >= 2800) return 'GRAO_MESTRE';
  if (mmr >= 2500) return 'MESTRE';
  if (mmr >= 2100) return 'DIAMANTE';
  if (mmr >= 1850) return 'ESMERALDA';
  if (mmr >= 1600) return 'PLATINA';
  return 'OURO';
}

function masteryLevel(points) {
  if (points >= 150000) return 7;
  if (points >= 80000) return 6;
  if (points >= 21600) return 5;
  if (points >= 12600) return 4;
  if (points >= 6000) return 3;
  if (points >= 1800) return 2;
  return 1;
}

// Matches are generated in chronological order so ids follow dates.
const dates = Array.from({ length: MATCH_COUNT }, randomDateTime).sort();
const matches = dates.map(generateMatch);

const newPlayers = players.filter((p) => p.id > ORIGINAL_MAX_ID);

const profiles = newPlayers.map((p) => {
  const mmr = randInt(1500, 3050);
  const tier = tierFor(mmr);
  const apex = ['MESTRE', 'GRAO_MESTRE', 'DESAFIANTE'].includes(tier);
  return {
    playerId: p.id,
    modeId: 1,
    mmr,
    lp: apex ? randInt(0, 400) : randInt(0, 99),
    tier,
    division: apex ? 'I' : pick(['I', 'II', 'III', 'IV']),
  };
});

const masteries = [];
for (const p of newPlayers) {
  const games = new Map(); // championId -> { count, last }
  for (const m of matches) {
    const part = m.participants.find((x) => x.playerId === p.id);
    if (!part) continue;
    const entry = games.get(part.championId) ?? { count: 0, last: null };
    entry.count++;
    entry.last = m.dateTime.slice(0, 10);
    games.set(part.championId, entry);
  }
  const top = [...games.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0] - b[0])
    .slice(0, randInt(1, 4));
  for (const [championId, { count, last }] of top) {
    const points = count * randInt(15000, 30000) + randInt(0, 100000);
    masteries.push({ playerId: p.id, championId, level: masteryLevel(points), points, last });
  }
}

// ---------- Write to the database ----------

async function seed(client) {
  await client.query('DELETE FROM partida WHERE idpartida > $1', [ORIGINAL_MAX_ID]);
  await client.query('DELETE FROM maestria WHERE idjogador > $1', [ORIGINAL_MAX_ID]);
  await client.query('DELETE FROM perfil_competitivo WHERE idjogador > $1', [ORIGINAL_MAX_ID]);

  await client.query(
    `INSERT INTO jogador (idjogador, nickname, nivel)
     SELECT * FROM unnest($1::int[], $2::text[], $3::int[])
     ON CONFLICT (idjogador) DO UPDATE SET nickname = EXCLUDED.nickname, nivel = EXCLUDED.nivel`,
    [
      newPlayers.map((p) => p.id),
      newPlayers.map((p) => p.nickname),
      newPlayers.map((p) => p.nivel),
    ],
  );

  const newChampions = champions.filter((c) => c.id > ORIGINAL_MAX_ID);
  await client.query(
    `INSERT INTO campeao (idcampeao, nomecampeao, classe, funcao, dificuldade, tiporecurso)
     SELECT * FROM unnest($1::int[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[])
     ON CONFLICT (idcampeao) DO UPDATE SET nomecampeao = EXCLUDED.nomecampeao,
       classe = EXCLUDED.classe, funcao = EXCLUDED.funcao,
       dificuldade = EXCLUDED.dificuldade, tiporecurso = EXCLUDED.tiporecurso`,
    [
      newChampions.map((c) => c.id),
      newChampions.map((c) => c.name),
      newChampions.map((c) => c.classe),
      newChampions.map((c) => c.funcao),
      newChampions.map((c) => c.dificuldade),
      newChampions.map((c) => c.tipoRecurso),
    ],
  );

  // Explicit ids keep every run identical: matches 11..310, participations after the original ones.
  const { rows } = await client.query(
    'SELECT COALESCE(MAX(idparticipacao), 0) AS max FROM participacao',
  );
  let nextParticipationId = rows[0].max + 1;

  const partida = { id: [], date: [], duration: [], winner: [], mode: [] };
  const part = {
    id: [],
    kills: [],
    deaths: [],
    assists: [],
    gold: [],
    damage: [],
    level: [],
    role: [],
    team: [],
    match: [],
    player: [],
    champion: [],
  };
  const items = { part: [], item: [] };
  const spells = { slot: [], part: [], spell: [] };
  const runes = { part: [], page: [] };

  matches.forEach((m, i) => {
    const matchId = ORIGINAL_MAX_ID + 1 + i;
    partida.id.push(matchId);
    partida.date.push(m.dateTime);
    partida.duration.push(m.duration);
    partida.winner.push(m.winner);
    partida.mode.push(m.modeId);
    for (const p of m.participants) {
      const pid = nextParticipationId++;
      part.id.push(pid);
      part.kills.push(p.kills);
      part.deaths.push(p.deaths);
      part.assists.push(p.assists);
      part.gold.push(p.gold);
      part.damage.push(p.damage);
      part.level.push(p.finalLevel);
      part.role.push(p.role);
      part.team.push(p.team);
      part.match.push(matchId);
      part.player.push(p.playerId);
      part.champion.push(p.championId);
      for (const itemId of p.itemIds) {
        items.part.push(pid);
        items.item.push(itemId);
      }
      p.spellIds.forEach((spellId, s) => {
        spells.slot.push(s + 1);
        spells.part.push(pid);
        spells.spell.push(spellId);
      });
      runes.part.push(pid);
      runes.page.push(p.runePageId);
    }
  });

  await client.query(
    `INSERT INTO partida (idpartida, datahora, duracao, equipevencedora, idmodojogo)
     SELECT * FROM unnest($1::int[], $2::timestamp[], $3::int[], $4::text[], $5::int[])`,
    [partida.id, partida.date, partida.duration, partida.winner, partida.mode],
  );
  await client.query(
    `INSERT INTO participacao (idparticipacao, kills, deaths, assists, ouro, danocausado,
       nivelfinal, rota, equipe, idpartida, idjogador, idcampeao)
     SELECT * FROM unnest($1::int[], $2::int[], $3::int[], $4::int[], $5::int[], $6::int[],
       $7::int[], $8::text[], $9::text[], $10::int[], $11::int[], $12::int[])`,
    [
      part.id,
      part.kills,
      part.deaths,
      part.assists,
      part.gold,
      part.damage,
      part.level,
      part.role,
      part.team,
      part.match,
      part.player,
      part.champion,
    ],
  );
  await client.query(
    `INSERT INTO participacao_item (idparticipacao, iditem)
     SELECT * FROM unnest($1::int[], $2::int[])`,
    [items.part, items.item],
  );
  await client.query(
    `INSERT INTO participacao_feitico (slot, idparticipacao, idfeitico)
     SELECT * FROM unnest($1::int[], $2::int[], $3::int[])`,
    [spells.slot, spells.part, spells.spell],
  );
  await client.query(
    `INSERT INTO participacao_pagina_runas (idparticipacao, idpaginarunas)
     SELECT * FROM unnest($1::int[], $2::int[])`,
    [runes.part, runes.page],
  );

  await client.query(
    `INSERT INTO perfil_competitivo (mmr, pdl, maiorelo, divisao, idjogador, idmodojogo)
     SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::text[], $5::int[], $6::int[])`,
    [
      profiles.map((p) => p.mmr),
      profiles.map((p) => p.lp),
      profiles.map((p) => p.tier),
      profiles.map((p) => p.division),
      profiles.map((p) => p.playerId),
      profiles.map((p) => p.modeId),
    ],
  );
  await client.query(
    `INSERT INTO maestria (nivel, pontuacao, dataultimapartida, idjogador, idcampeao)
     SELECT * FROM unnest($1::int[], $2::int[], $3::date[], $4::int[], $5::int[])`,
    [
      masteries.map((m) => m.level),
      masteries.map((m) => m.points),
      masteries.map((m) => m.last),
      masteries.map((m) => m.playerId),
      masteries.map((m) => m.championId),
    ],
  );

  for (const [table, column] of [
    ['jogador', 'idjogador'],
    ['campeao', 'idcampeao'],
    ['partida', 'idpartida'],
    ['participacao', 'idparticipacao'],
  ]) {
    // Table and column names are constants from this list, never user input.
    await client.query(
      `SELECT setval(pg_get_serial_sequence($1, $2), (SELECT MAX(${column}) FROM ${table}))`,
      [table, column],
    );
  }
}

const COUNTED_TABLES = [
  'jogador',
  'campeao',
  'partida',
  'participacao',
  'participacao_item',
  'participacao_feitico',
  'participacao_pagina_runas',
  'perfil_competitivo',
  'maestria',
];

async function printCounts(client) {
  const { rows } = await client.query(
    COUNTED_TABLES.map((t) => `SELECT '${t}' AS table, COUNT(*)::int AS rows FROM ${t}`).join(
      ' UNION ALL ',
    ),
  );
  console.table(rows);
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: true });
try {
  await client.connect();
  await client.query('BEGIN');
  await seed(client);
  await client.query('COMMIT');
  console.log(`Seeded ${matches.length} matches.`);
  await printCounts(client);
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
