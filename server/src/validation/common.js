import { z } from 'zod';

export const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
export const TEAMS = ['AZUL', 'VERMELHO'];

// Query strings arrive as text; an empty value means "not set".
const emptyToUndefined = (value) => (value === '' ? undefined : value);

export const optionalId = (label) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${label} inválido.` })
      .int({ error: `${label} inválido.` })
      .positive({ error: `${label} inválido.` })
      .max(2147483647, { error: `${label} inválido.` })
      .optional(),
  );

export const idParams = (label) =>
  z.object({
    id: z.coerce
      .number({ error: `${label} inválido.` })
      .int({ error: `${label} inválido.` })
      .positive({ error: `${label} inválido.` })
      .max(2147483647, { error: `${label} inválido.` }),
  });

export const optionalEnum = (values, message) =>
  z.preprocess(emptyToUndefined, z.enum(values, { error: message }).optional());

function isRealDate(value) {
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const optionalDate = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Data inválida. Use AAAA-MM-DD.' })
    .refine(isRealDate, { error: 'Data inválida. Use AAAA-MM-DD.' })
    .optional(),
);

export const intInRange = (min, max, fallback, message) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: message })
      .int({ error: message })
      .min(min, { error: message })
      .max(max, { error: message })
      .default(fallback),
  );
