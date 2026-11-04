import { describe, expect, it } from 'vitest';
import { readDatabaseUrl } from '../src/db/databaseUrl.js';

const URL =
  'postgresql://user:pass@ep-example-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require';

describe('readDatabaseUrl', () => {
  it.each([
    ['as is', URL],
    ['with surrounding spaces', `  ${URL}\n`],
    ['in double quotes', `"${URL}"`],
    ['in single quotes', `'${URL}'`],
    ['postgres:// scheme', URL.replace('postgresql://', 'postgres://')],
  ])('accepts the connection string %s', (_, raw) => {
    expect(readDatabaseUrl(raw)).toBe(
      raw.includes('postgres://') ? URL.replace('postgresql://', 'postgres://') : URL,
    );
  });

  it.each([
    ['a DATABASE_URL= prefix', `DATABASE_URL=${URL}`],
    ['a psql command', `psql '${URL}'`],
    ['unbalanced quotes', `"${URL}`],
  ])('rejects %s with an explanation', (_, raw) => {
    expect(() => readDatabaseUrl(raw)).toThrow(/must start with postgresql:\/\//);
  });

  it.each(['', '   '])('rejects a missing value (%o)', (raw) => {
    expect(() => readDatabaseUrl(raw)).toThrow(/DATABASE_URL is not set/);
  });
});
