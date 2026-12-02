// Reads MONGODB_URI, forgiving the usual copy-paste extras (surrounding spaces or quotes).
// Anything else that is not a mongodb:// or mongodb+srv:// URI stops the server with an
// explanation instead of failing later on every query.
export function readMongoUri(raw = process.env.MONGODB_URI) {
  if (!raw || !raw.trim()) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  }
  const value = raw
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
    .trim();
  if (!/^mongodb(\+srv)?:\/\//.test(value)) {
    throw new Error(
      'MONGODB_URI must start with mongodb+srv:// (or mongodb://). Check the value for a ' +
        '"MONGODB_URI=" prefix, a mongosh command, or other text around the connection string.',
    );
  }
  if (value.includes('<db_password>') || value.includes('<db_username>')) {
    throw new Error(
      'MONGODB_URI still has the <db_username>/<db_password> placeholder from Atlas.',
    );
  }
  return value;
}
