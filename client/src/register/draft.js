import { ROLES, TEAMS } from '../../../shared/matchRules.js';

// The wizard's state: one draft, edited through a reducer and mirrored to sessionStorage so
// a reload does not lose it (SPEC 8.2). Form values stay strings until the payload is built.

const STORAGE_KEY = 'scrimlog:registrar-partida';
const VERSION = 1;

// Participants are fixed rows: AZUL TOP..SUPORTE (0-4), then VERMELHO (5-9). Their index is
// the index the API reports errors with (participants.7.playerId).
export const PARTICIPANT_SLOTS = TEAMS.flatMap((team) => ROLES.map((role) => ({ team, role })));

const emptyParticipant = ({ team, role }) => ({
  team,
  role,
  playerId: '',
  championId: '',
  kills: '',
  deaths: '',
  assists: '',
  gold: '',
  damage: '',
  finalLevel: '',
  itemIds: [],
  spellIds: ['', ''],
  runePageId: '',
});

export const emptyDraft = () => ({
  modeId: '',
  playedAt: '',
  duration: '',
  winner: '',
  participants: PARTICIPANT_SLOTS.map(emptyParticipant),
});

export const initialState = () => ({ step: 1, selected: 0, draft: emptyDraft() });

export function loadState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved?.version === VERSION && saved.state?.draft?.participants?.length === 10) {
      return { ...initialState(), ...saved.state };
    }
  } catch {
    // Storage blocked or corrupt: start fresh.
  }
  return initialState();
}

export function saveState(state) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ version: VERSION, state }));
  } catch {
    // Private mode or full storage: the draft just is not kept.
  }
}

export function clearSavedState() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function isDraftEmpty(draft) {
  return JSON.stringify(draft) === JSON.stringify(emptyDraft());
}

export function reducer(state, action) {
  switch (action.type) {
    case 'setMatchField':
      return { ...state, draft: { ...state.draft, [action.key]: action.value } };
    case 'setParticipant': {
      const participants = state.draft.participants.map((p, i) =>
        i === action.index ? { ...p, [action.key]: action.value } : p,
      );
      return { ...state, draft: { ...state.draft, participants } };
    }
    case 'toggleItem': {
      const participants = state.draft.participants.map((p, i) => {
        if (i !== action.index) return p;
        const has = p.itemIds.includes(action.itemId);
        return {
          ...p,
          itemIds: has
            ? p.itemIds.filter((id) => id !== action.itemId)
            : [...p.itemIds, action.itemId],
        };
      });
      return { ...state, draft: { ...state.draft, participants } };
    }
    case 'setSpell': {
      const participants = state.draft.participants.map((p, i) => {
        if (i !== action.index) return p;
        const spellIds = [...p.spellIds];
        spellIds[action.slot] = action.value;
        return { ...p, spellIds };
      });
      return { ...state, draft: { ...state.draft, participants } };
    }
    case 'goTo':
      return { ...state, step: action.step };
    case 'select':
      return { ...state, selected: action.index };
    case 'reset':
      return initialState();
    default:
      return state;
  }
}

// Duration as typed: digits only, the last two are the seconds, so the colon never has to be
// typed (phone number pads have no ":"). "3215" -> "32:15", "500" -> "5:00", "32" -> "32".
// A typed colon is dropped and put back in the same place; at most 4 digits (90:00).
export function formatDurationInput(text) {
  const digits = String(text).replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, -2)}:${digits.slice(-2)}` : digits;
}

// "32:15" -> 1935; anything else -> null.
export function parseDuration(text) {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(String(text).trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

const toInt = (value) => (value === '' ? null : Number(value));

// Draft -> POST /api/matches body (SPEC 6.4).
export function toPayload(draft) {
  return {
    modeId: toInt(draft.modeId),
    playedAt: draft.playedAt,
    durationSec: parseDuration(draft.duration),
    winner: draft.winner,
    participants: draft.participants.map((p) => ({
      team: p.team,
      role: p.role,
      playerId: toInt(p.playerId),
      championId: toInt(p.championId),
      kills: toInt(p.kills),
      deaths: toInt(p.deaths),
      assists: toInt(p.assists),
      gold: toInt(p.gold),
      damage: toInt(p.damage),
      finalLevel: toInt(p.finalLevel),
      itemIds: p.itemIds.map(Number),
      spellIds: p.spellIds.map(toInt),
      runePageId: toInt(p.runePageId),
    })),
  };
}
