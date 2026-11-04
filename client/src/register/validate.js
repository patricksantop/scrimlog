import {
  DURATION_MAX,
  DURATION_MIN,
  MAX_ITEMS,
  MESSAGES,
  TEAMS,
  checkMatchRules,
  isRealDateTime,
  nowInAppZone,
} from '../../../shared/matchRules.js';
import { parseDuration } from './draft.js';

// Client mirror of rules R2-R13 (SPEC 7.1), same messages and paths as the API. R1 (ids
// exist) cannot fail here: every choice comes from /api/lookups. R6 cannot either: each row
// has a fixed role. The server still checks both.

export const STEP_LABELS = ['Partida', 'Equipes', 'Builds', 'Revisão'];

const STEP2_KEYS = new Set([
  'team',
  'role',
  'playerId',
  'championId',
  'kills',
  'deaths',
  'assists',
]);

// The step a field lives on, for any error path (client or API).
export function stepOf(path) {
  if (path === 'participants' || path.startsWith('teams.')) return 2;
  const match = /^participants\.\d+\.(\w+)/.exec(path);
  if (match) return STEP2_KEYS.has(match[1]) ? 2 : 3;
  return 1;
}

// API paths point at array elements (participants.0.itemIds.1); fields show the whole list.
export const fieldKey = (path) => path.replace(/\.(itemIds|spellIds)\.\d+$/, '.$1');

export const fieldId = (path) => `f-${fieldKey(path).replace(/\./g, '-')}`;

// API error paths the wizard can show next to a field; anything else goes to a banner.
const FIELD_PATH =
  /^(modeId|playedAt|durationSec|winner|participants|teams\.(AZUL|VERMELHO)\.(kills|players)|participants\.\d\.(team|role|playerId|championId|kills|deaths|assists|gold|damage|finalLevel|runePageId|(itemIds|spellIds)(\.\d+)?))$/;
export const isFieldPath = (path) => FIELD_PATH.test(path);

export const participantIndex = (path) => {
  const match = /^participants\.(\d+)\./.exec(path);
  return match ? Number(match[1]) : null;
};

const isCount = (value) => /^\d{1,9}$/.test(String(value));

export function validateDraft(draft, lookups) {
  const errors = {};
  const fail = (path, message) => {
    if (!errors[path]) errors[path] = message;
  };

  // Step 1 - Partida
  if (!draft.modeId) fail('modeId', MESSAGES.chooseMode);
  if (!draft.playedAt) {
    fail('playedAt', 'Informe a data e a hora da partida.');
  } else {
    const value = draft.playedAt.length === 16 ? `${draft.playedAt}:00` : draft.playedAt;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) || !isRealDateTime(value)) {
      fail('playedAt', MESSAGES.invalidDate);
    } else if (value > nowInAppZone()) {
      fail('playedAt', MESSAGES.futureDate); // R2
    }
  }
  const seconds = parseDuration(draft.duration);
  if (String(draft.duration).trim() === '') fail('durationSec', 'Informe a duração da partida.');
  else if (seconds === null) fail('durationSec', 'Use o formato mm:ss, por exemplo 32:15.');
  else if (seconds < DURATION_MIN || seconds > DURATION_MAX) fail('durationSec', MESSAGES.duration); // R3
  if (!TEAMS.includes(draft.winner)) fail('winner', MESSAGES.winner); // R4

  // Step 2 - Equipes
  draft.participants.forEach((p, i) => {
    const at = `participants.${i}`;
    if (!p.playerId) fail(`${at}.playerId`, MESSAGES.choosePlayer);
    if (!p.championId) fail(`${at}.championId`, MESSAGES.chooseChampion);
    for (const key of ['kills', 'deaths', 'assists']) {
      if (!isCount(p[key])) fail(`${at}.${key}`, MESSAGES.invalid); // R9
    }
  });
  // R5: every role of a team needs a player.
  for (const team of TEAMS) {
    if (draft.participants.some((p) => p.team === team && !p.playerId)) {
      fail(`teams.${team}.players`, MESSAGES.fivePerTeam);
    }
  }
  // R7, R8, R10 (shared with the server).
  const nameOf = (rows, field) => (id) => rows.find((r) => r.id === id)?.[field] ?? String(id);
  const modeName = lookups.modes.find((m) => String(m.id) === String(draft.modeId))?.name;
  const cross = checkMatchRules(
    {
      participants: draft.participants.map((p) => ({
        team: p.team,
        role: p.role,
        playerId: p.playerId ? Number(p.playerId) : null,
        championId: p.championId ? Number(p.championId) : null,
        kills: p.kills,
        deaths: p.deaths,
      })),
    },
    {
      nicknameOf: nameOf(lookups.players, 'nickname'),
      championNameOf: nameOf(lookups.champions, 'name'),
      modeName,
    },
  );
  for (const d of cross) fail(d.path, d.message);

  // Step 3 - Builds
  draft.participants.forEach((p, i) => {
    const at = `participants.${i}`;
    if (!isCount(p.gold)) fail(`${at}.gold`, MESSAGES.invalid); // R9
    if (!isCount(p.damage)) fail(`${at}.damage`, MESSAGES.invalid);
    const level = Number(p.finalLevel);
    if (!isCount(p.finalLevel) || level < 1 || level > 18)
      fail(`${at}.finalLevel`, MESSAGES.invalid);
    if (p.itemIds.length > MAX_ITEMS || new Set(p.itemIds).size !== p.itemIds.length) {
      fail(`${at}.itemIds`, MESSAGES.items); // R11
    }
    const [s1, s2] = p.spellIds;
    if (!s1 || !s2 || s1 === s2) fail(`${at}.spellIds`, MESSAGES.spells); // R12
    if (!p.runePageId) fail(`${at}.runePageId`, MESSAGES.runePage); // R13
  });

  return errors;
}

export function errorsForStep(errors, step) {
  return Object.keys(errors).filter((path) => stepOf(path) === step);
}

// On the Equipes rosters a row shows one error at a time: the first of its fields in this
// order. The others stay hidden (no message, no red border) until it is fixed.
const ROW_ORDER = ['team', 'role', 'playerId', 'championId', 'kills', 'deaths', 'assists'];

const rank = (path) => ROW_ORDER.indexOf(/\.(\w+)$/.exec(path)?.[1]);

// Top-to-bottom screen order for focusing the first error: participant rows by index and
// field, then anything not tied to a row.
export function byScreenOrder(a, b) {
  const ia = participantIndex(a) ?? Infinity;
  const ib = participantIndex(b) ?? Infinity;
  return ia - ib || rank(a) - rank(b);
}

export function oneErrorPerRow(errors) {
  const shown = {};
  const rowsWithError = new Set();
  const rosterPaths = Object.keys(errors)
    .filter((path) => stepOf(path) === 2 && participantIndex(path) !== null)
    .sort((a, b) => participantIndex(a) - participantIndex(b) || rank(a) - rank(b));
  for (const path of rosterPaths) {
    const row = participantIndex(path);
    if (!rowsWithError.has(row)) {
      rowsWithError.add(row);
      shown[path] = errors[path];
    }
  }
  for (const [path, message] of Object.entries(errors)) {
    if (!(stepOf(path) === 2 && participantIndex(path) !== null)) shown[path] = message;
  }
  return shown;
}

// A participant's build (step 3) is complete when none of its step-3 fields has an error.
export function buildComplete(errors, index) {
  return !Object.keys(errors).some(
    (path) => stepOf(path) === 3 && participantIndex(path) === index,
  );
}

// Wires a control to its error: id, aria-invalid and aria-describedby (SPEC 9.3).
export function controlProps(path, errors, { withId = true } = {}) {
  const id = fieldId(path);
  const message = errors[path];
  return {
    ...(withId ? { id } : {}),
    'aria-invalid': message ? true : undefined,
    'aria-describedby': message ? `${id}-error` : undefined,
  };
}
