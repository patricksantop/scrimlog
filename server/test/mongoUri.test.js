import { describe, expect, it } from 'vitest';
import { readMongoUri } from '../src/db/mongoUri.js';

const URI = 'mongodb+srv://user:pass@cluster0.example.mongodb.net/?retryWrites=true&w=majority';

describe('readMongoUri', () => {
  it.each([
    ['as is', URI],
    ['with surrounding spaces', `  ${URI}\n`],
    ['in double quotes', `"${URI}"`],
    ['in single quotes', `'${URI}'`],
  ])('accepts the connection string %s', (_, raw) => {
    expect(readMongoUri(raw)).toBe(URI);
  });

  it('accepts the mongodb:// scheme', () => {
    const plain = 'mongodb://user:pass@localhost:27017/';
    expect(readMongoUri(plain)).toBe(plain);
  });

  it.each([
    ['a MONGODB_URI= prefix', `MONGODB_URI=${URI}`],
    ['a mongosh command', `mongosh "${URI}"`],
    ['unbalanced quotes', `"${URI}`],
    ['a postgres URL', 'postgresql://user:pass@host/db'],
  ])('rejects %s with an explanation', (_, raw) => {
    expect(() => readMongoUri(raw)).toThrow(/must start with mongodb\+srv:\/\//);
  });

  it('rejects the Atlas placeholder', () => {
    expect(() =>
      readMongoUri('mongodb+srv://<db_username>:<db_password>@cluster0.example.mongodb.net/'),
    ).toThrow(/placeholder/);
  });

  it.each(['', '   '])('rejects a missing value (%o)', (raw) => {
    expect(() => readMongoUri(raw)).toThrow(/MONGODB_URI is not set/);
  });
});
