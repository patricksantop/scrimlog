// Shared by the db/mongo scripts: connects with MONGODB_URI from .env.
import '../../server/src/loadEnv.js';
import { MongoClient } from 'mongodb';
import { readMongoUri } from '../../server/src/db/mongoUri.js';

// --db <name> overrides MONGODB_DB (e.g. to fill the test database).
export function dbNameFromArgs(argv = process.argv) {
  const i = argv.indexOf('--db');
  return i > 0 ? argv[i + 1] : process.env.MONGODB_DB || 'scrimlog';
}

export async function connect(dbName) {
  const client = new MongoClient(readMongoUri());
  await client.connect();
  return { client, db: client.db(dbName) };
}
