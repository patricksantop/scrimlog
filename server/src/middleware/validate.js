import { validationError } from '../errors.js';

export function zodDetails(zodError) {
  return zodError.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

// Parses req.query or req.params with a zod schema and stores the result on req.valid.
// (Express 5 makes req.query read-only, so the parsed values live elsewhere.)
export function validate(source, schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(validationError(zodDetails(result.error)));
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}
