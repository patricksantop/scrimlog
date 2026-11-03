import { AppError } from '../errors.js';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';

function toAppError(err) {
  if (err instanceof AppError) return err;
  if (err.type === 'entity.parse.failed') {
    return new AppError(400, 'VALIDATION_ERROR', 'O corpo da requisição não é um JSON válido.');
  }
  if (err.type === 'entity.too.large') {
    return new AppError(400, 'VALIDATION_ERROR', 'O corpo da requisição excede 100 kB.');
  }
  if (err.code === PG_UNIQUE_VIOLATION) {
    return new AppError(409, 'CONFLICT', 'Registro duplicado.');
  }
  if (err.code === PG_FOREIGN_KEY_VIOLATION || err.code === PG_CHECK_VIOLATION) {
    return new AppError(400, 'VALIDATION_ERROR', 'Dados inválidos.');
  }
  return null;
}

// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity
export function errorHandler(err, req, res, next) {
  const appError = toAppError(err);
  if (!appError) {
    console.error(err.stack || err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Erro interno do servidor.' } });
    return;
  }
  const body = { code: appError.code, message: appError.message };
  if (appError.details) body.details = appError.details;
  res.status(appError.status).json({ error: body });
}
