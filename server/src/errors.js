// Errors the API turns into the { error: { code, message, details? } } shape (SPEC 6.5).
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const notFoundError = (message) => new AppError(404, 'NOT_FOUND', message);

export const validationError = (details, message = 'Parâmetros inválidos.') =>
  new AppError(400, 'VALIDATION_ERROR', message, details);
