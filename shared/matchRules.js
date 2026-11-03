// Match registration rules shared by the server (authority) and the wizard (mirror), so both
// show the same Portuguese messages at the same paths (SPEC 7.1). Pure: no I/O, no imports.

export const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
export const TEAMS = ['AZUL', 'VERMELHO'];
export const TEAM_LABEL = { AZUL: 'Azul', VERMELHO: 'Vermelho' };

// Dates are local to the players, who are in Brazil; the server may run in UTC.
export const APP_TIME_ZONE = 'America/Sao_Paulo';
export const ONE_FOR_ALL = 'One For All';

export const MESSAGES = {
  invalid: 'Valor inválido.', // R9
  invalidDate: 'Data inválida.',
  futureDate: 'A data da partida não pode estar no futuro.', // R2
  duration: 'Duração deve estar entre 5:00 e 90:00.', // R3
  winner: 'Escolha a equipe vencedora.', // R4
  fivePerTeam: 'Cada equipe precisa de 5 jogadores.', // R5
  items: 'Máximo de 6 itens, sem repetição.', // R11
  spells: 'Escolha 2 feitiços diferentes.', // R12
  runePage: 'Escolha uma página de runas.', // R13
  chooseMode: 'Escolha o modo de jogo.',
  choosePlayer: 'Escolha um jogador.',
  chooseChampion: 'Escolha um campeão.',
  roleTaken: (role, team) => `${role} já está preenchida no Time ${TEAM_LABEL[team]}.`, // R6
  playerTwice: (nickname, team) =>
    `${nickname} já está no Time ${TEAM_LABEL[team]}. ` +
    'Cada jogador só pode aparecer uma vez por partida.', // R7
  championTwice: (champion) => `${champion} já foi escolhido nesta partida.`, // R8
  killsOverDeaths: (team) => `Abates do Time ${TEAM_LABEL[team]} excedem as mortes do adversário.`, // R10
};

export const DURATION_MIN = 300;
export const DURATION_MAX = 5400;
export const MAX_ITEMS = 6;

// Current wall-clock time in the app time zone, as YYYY-MM-DDTHH:MM:SS.
export function nowInAppZone(now = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  return parts.replace(' ', 'T');
}

// YYYY-MM-DDTHH:MM:SS names a real calendar date and time.
export function isRealDateTime(value) {
  const [date, time] = value.split('T');
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi, s] = time.split(':').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === d &&
    dt.getUTCHours() === h &&
    dt.getUTCMinutes() === mi &&
    dt.getUTCSeconds() === s
  );
}

const otherTeam = (team) => (team === 'AZUL' ? 'VERMELHO' : 'AZUL');

// Cross-field rules R5-R8 and R10. `nicknameOf`, `championNameOf` and `modeName` come from
// the database on the server and from /api/lookups in the wizard. Participants without a
// player or champion yet (only possible in the wizard) are skipped by R7 / R8.
export function checkMatchRules(input, { nicknameOf, championNameOf, modeName }) {
  const details = [];
  const fail = (path, message) => details.push({ path, message });
  const ps = input.participants;

  // R5: exactly 10 participants, 5 per team.
  const perTeam = (team) => ps.filter((p) => p.team === team).length;
  if (ps.length !== 10 || TEAMS.some((team) => perTeam(team) !== 5)) {
    fail('participants', MESSAGES.fivePerTeam);
  }

  const rolesTaken = new Set();
  const playerTeam = new Map();
  const championsTaken = new Set();
  const championPerTeam = modeName === ONE_FOR_ALL;

  ps.forEach((p, i) => {
    const at = `participants.${i}`;

    // R6: each team has each role exactly once (with R5, all five roles are covered).
    const roleKey = `${p.team}:${p.role}`;
    if (rolesTaken.has(roleKey)) fail(`${at}.role`, MESSAGES.roleTaken(p.role, p.team));
    rolesTaken.add(roleKey);

    // R7: a player appears once in the match.
    if (p.playerId != null) {
      if (playerTeam.has(p.playerId)) {
        fail(
          `${at}.playerId`,
          MESSAGES.playerTwice(nicknameOf(p.playerId), playerTeam.get(p.playerId)),
        );
      } else {
        playerTeam.set(p.playerId, p.team);
      }
    }

    // R8: a champion appears once per match; in One For All, once per team.
    if (p.championId != null) {
      const championKey = championPerTeam ? `${p.team}:${p.championId}` : `${p.championId}`;
      if (championsTaken.has(championKey)) {
        fail(`${at}.championId`, MESSAGES.championTwice(championNameOf(p.championId)));
      }
      championsTaken.add(championKey);
    }
  });

  // R10: a team's kills cannot exceed the other team's deaths.
  const sum = (team, key) =>
    ps.filter((p) => p.team === team).reduce((t, p) => t + (Number(p[key]) || 0), 0);
  for (const team of TEAMS) {
    if (sum(team, 'kills') > sum(otherTeam(team), 'deaths')) {
      fail(`teams.${team}.kills`, MESSAGES.killsOverDeaths(team));
    }
  }

  return details;
}
