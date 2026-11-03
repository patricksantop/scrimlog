import { z } from 'zod';
import { ROLES, TEAMS } from './common.js';

// Shape rules for POST /api/matches (SPEC 7.1). Cross-field rules live in matchService.

// Dates are local to the players, who are in Brazil; the server may run in UTC.
export const APP_TIME_ZONE = 'America/Sao_Paulo';

const INT_MAX = 2147483647;
const INVALID = 'Valor inválido.';
const R2 = 'A data da partida não pode estar no futuro.';
const R3 = 'Duração deve estar entre 5:00 e 90:00.';
const R4 = 'Escolha a equipe vencedora.';
const R11 = 'Máximo de 6 itens, sem repetição.';
const R12 = 'Escolha 2 feitiços diferentes.';
const R13 = 'Escolha uma página de runas.';

const id = (message) =>
  z
    .number({ error: message })
    .int({ error: message })
    .positive({ error: message })
    .max(INT_MAX, { error: message });

// R9: integers >= 0.
const stat = z
  .number({ error: INVALID })
  .int({ error: INVALID })
  .min(0, { error: INVALID })
  .max(INT_MAX, { error: INVALID });

const isDistinct = (values) => new Set(values).size === values.length;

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

function isRealDateTime(value) {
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

// R2. Accepts YYYY-MM-DDTHH:MM or YYYY-MM-DDTHH:MM:SS (no time zone) and normalizes to seconds.
const playedAt = z.string({ error: 'Data inválida.' }).transform((value, ctx) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    ctx.addIssue({ code: 'custom', message: 'Data inválida.' });
    return z.NEVER;
  }
  const normalized = value.length === 16 ? `${value}:00` : value;
  if (!isRealDateTime(normalized)) {
    ctx.addIssue({ code: 'custom', message: 'Data inválida.' });
    return z.NEVER;
  }
  if (normalized > nowInAppZone()) {
    ctx.addIssue({ code: 'custom', message: R2 });
    return z.NEVER;
  }
  return normalized;
});

const participant = z.object({
  team: z.enum(TEAMS, { error: 'Equipe inválida.' }),
  role: z.enum(ROLES, { error: 'Rota inválida.' }),
  playerId: id('Escolha um jogador.'),
  championId: id('Escolha um campeão.'),
  kills: stat,
  deaths: stat,
  assists: stat,
  gold: stat,
  damage: stat,
  finalLevel: z
    .number({ error: INVALID })
    .int({ error: INVALID })
    .min(1, { error: INVALID })
    .max(18, { error: INVALID }),
  // R11
  itemIds: z
    .array(id(INVALID), { error: R11 })
    .max(6, { error: R11 })
    .refine(isDistinct, { error: R11 })
    .default([]),
  // R12: array order is slot 1, slot 2.
  spellIds: z
    .array(id(INVALID), { error: R12 })
    .length(2, { error: R12 })
    .refine(isDistinct, { error: R12 }),
  // R13
  runePageId: id(R13),
});

export const createMatchBody = z.object({
  modeId: id('Escolha o modo de jogo.'),
  playedAt,
  // R3
  durationSec: z
    .number({ error: R3 })
    .int({ error: R3 })
    .min(300, { error: R3 })
    .max(5400, { error: R3 }),
  // R4
  winner: z.enum(TEAMS, { error: R4 }),
  // R5 (exactly 10, 5 per team) is checked in matchService with the other cross-field rules.
  participants: z.array(participant, { error: 'Cada equipe precisa de 5 jogadores.' }).max(20, {
    error: 'Cada equipe precisa de 5 jogadores.',
  }),
});
