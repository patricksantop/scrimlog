import { z } from 'zod';
import { ROLES, idParams, intInRange, optionalDate, optionalEnum, optionalId } from './common.js';

export const searchQuery = z
  .object({
    playerId: optionalId('Jogador'),
    championId: optionalId('Campeão'),
    role: optionalEnum(ROLES, 'Rota inválida.'),
    modeId: optionalId('Modo de jogo'),
    result: optionalEnum(['win', 'loss'], 'Resultado inválido. Use win ou loss.'),
    from: optionalDate,
    to: optionalDate,
    page: intInRange(1, 100000, 1, 'Página inválida.'),
    pageSize: intInRange(1, 50, 20, 'pageSize deve estar entre 1 e 50.'),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    error: 'A data inicial deve ser anterior ou igual à data final.',
    path: ['from'],
  });

export const recentQuery = z.object({
  limit: intInRange(1, 20, 4, 'limit deve estar entre 1 e 20.'),
});

export const matchParams = idParams('Partida');
