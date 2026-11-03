import { validationError } from '../errors.js';

// Zod issues as [{ path, message }], e.g. path "participants.7.playerId". A field that fails
// several checks with the same message is reported once.
export function zodDetails(zodError) {
  const seen = new Set();
  const details = [];
  for (const issue of zodError.issues) {
    const detail = { path: issue.path.join('.'), message: issue.message };
    const key = `${detail.path}|${detail.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      details.push(detail);
    }
  }
  return details;
}

// Parses req.query, req.params or req.body with a zod schema and stores the result on
// req.valid. (Express 5 makes req.query read-only, so the parsed values live elsewhere.)
export function validate(source, schema, message) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) return next(validationError(zodDetails(result.error), message));
    req.valid = { ...req.valid, [source]: result.data };
    next();
  };
}
