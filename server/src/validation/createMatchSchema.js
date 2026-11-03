import { z } from 'zod';
import {
  DURATION_MAX,
  DURATION_MIN,
  MAX_ITEMS,
  MESSAGES,
  ROLES,
  TEAMS,
  isRealDateTime,
  nowInAppZone,
} from '../../../shared/matchRules.js';

// Shape rules for POST /api/matches (SPEC 7.1). Messages and the cross-field rules are in
// shared/matchRules.js, which the wizard uses too.

const INT_MAX = 2147483647;

const id = (message) =>
  z
    .number({ error: message })
    .int({ error: message })
    .positive({ error: message })
    .max(INT_MAX, { error: message });

// R9: integers >= 0.
const stat = z
  .number({ error: MESSAGES.invalid })
  .int({ error: MESSAGES.invalid })
  .min(0, { error: MESSAGES.invalid })
  .max(INT_MAX, { error: MESSAGES.invalid });

const isDistinct = (values) => new Set(values).size === values.length;

// R2. Accepts YYYY-MM-DDTHH:MM or YYYY-MM-DDTHH:MM:SS (no time zone) and normalizes to seconds.
const playedAt = z.string({ error: MESSAGES.invalidDate }).transform((value, ctx) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    ctx.addIssue({ code: 'custom', message: MESSAGES.invalidDate });
    return z.NEVER;
  }
  const normalized = value.length === 16 ? `${value}:00` : value;
  if (!isRealDateTime(normalized)) {
    ctx.addIssue({ code: 'custom', message: MESSAGES.invalidDate });
    return z.NEVER;
  }
  if (normalized > nowInAppZone()) {
    ctx.addIssue({ code: 'custom', message: MESSAGES.futureDate });
    return z.NEVER;
  }
  return normalized;
});

const participant = z.object({
  team: z.enum(TEAMS, { error: 'Equipe inválida.' }),
  role: z.enum(ROLES, { error: 'Rota inválida.' }),
  playerId: id(MESSAGES.choosePlayer),
  championId: id(MESSAGES.chooseChampion),
  kills: stat,
  deaths: stat,
  assists: stat,
  gold: stat,
  damage: stat,
  finalLevel: z
    .number({ error: MESSAGES.invalid })
    .int({ error: MESSAGES.invalid })
    .min(1, { error: MESSAGES.invalid })
    .max(18, { error: MESSAGES.invalid }),
  // R11
  itemIds: z
    .array(id(MESSAGES.invalid), { error: MESSAGES.items })
    .max(MAX_ITEMS, { error: MESSAGES.items })
    .refine(isDistinct, { error: MESSAGES.items })
    .default([]),
  // R12: array order is slot 1, slot 2.
  spellIds: z
    .array(id(MESSAGES.invalid), { error: MESSAGES.spells })
    .length(2, { error: MESSAGES.spells })
    .refine(isDistinct, { error: MESSAGES.spells }),
  // R13
  runePageId: id(MESSAGES.runePage),
});

export const createMatchBody = z.object({
  modeId: id(MESSAGES.chooseMode),
  playedAt,
  // R3
  durationSec: z
    .number({ error: MESSAGES.duration })
    .int({ error: MESSAGES.duration })
    .min(DURATION_MIN, { error: MESSAGES.duration })
    .max(DURATION_MAX, { error: MESSAGES.duration }),
  // R4
  winner: z.enum(TEAMS, { error: MESSAGES.winner }),
  // R5 (exactly 10, 5 per team) is checked with the other cross-field rules.
  participants: z
    .array(participant, { error: MESSAGES.fivePerTeam })
    .max(20, { error: MESSAGES.fivePerTeam }),
});
