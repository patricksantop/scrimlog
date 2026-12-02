import { db } from '../db/mongo.js';

export async function ping() {
  await db.command({ ping: 1 });
}
