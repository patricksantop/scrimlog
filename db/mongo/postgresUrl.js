// Reads DATABASE_URL, forgiving the usual copy-paste extras (surrounding spaces or quotes).
// Anything else that is not a postgres:// URL stops the server with an explanation: pg would
// otherwise treat it as a relative URL, try to reach a host named "base" and fail with
// ENOTFOUND on every query.
export function readDatabaseUrl(raw = process.env.DATABASE_URL) {
  if (!raw || !raw.trim()) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  }
  const value = raw
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
    .trim();
  if (!/^postgres(ql)?:\/\//.test(value)) {
    throw new Error(
      'DATABASE_URL must start with postgresql:// (or postgres://). Check the value for a ' +
        '"DATABASE_URL=" prefix, a psql command, or other text around the connection string.',
    );
  }
  return value;
}
