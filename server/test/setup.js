import { afterAll } from 'vitest';
import { client } from '../src/db/mongo.js';

afterAll(async () => {
  await client.close();
});
