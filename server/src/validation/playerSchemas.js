import { z } from 'zod';
import { idParams } from './common.js';

export const playerListQuery = z.object({
  q: z
    .string({ error: 'Busca inválida.' })
    .trim()
    .max(50, { error: 'A busca deve ter no máximo 50 caracteres.' })
    .optional(),
});

export const playerParams = idParams('Jogador');
