// npm run db:setup: creates every collection with its validator and indexes (db/mongo/schema.js).
// Idempotent: an existing collection gets its validator updated (collMod) and missing indexes.
//
//   node db/mongo/setup.js [--db <name>]     (default: MONGODB_DB from .env)
import { pathToFileURL } from 'node:url';
import { collections } from './schema.js';
import { connect, dbNameFromArgs } from './connection.js';

export async function setup(db) {
  const existing = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name),
  );
  for (const [name, { validator, indexes }] of Object.entries(collections)) {
    const options = {
      validator: { $jsonSchema: validator },
      validationLevel: 'strict',
      validationAction: 'error',
    };
    if (existing.has(name)) await db.command({ collMod: name, ...options });
    else await db.createCollection(name, options);
    for (const { key, ...rest } of indexes) await db.collection(name).createIndex(key, rest);
    console.log(
      `${existing.has(name) ? 'updated' : 'created'} ${name} (${indexes.length} indexes)`,
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { client, db } = await connect(dbNameFromArgs());
  try {
    console.log(`database ${db.databaseName}`);
    await setup(db);
  } catch (err) {
    console.error('Setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}
