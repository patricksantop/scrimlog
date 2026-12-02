import '../loadEnv.js';
import { MongoClient } from 'mongodb';
import { readMongoUri } from './mongoUri.js';

// One shared client for the whole process (SPEC 10.3). The driver connects on the first
// operation and keeps a small pool; the free Atlas tier allows few connections.
export const client = new MongoClient(readMongoUri(), {
  maxPoolSize: 5,
  serverSelectionTimeoutMS: 10000,
  appName: 'scrimlog',
});

export const db = client.db(process.env.MONGODB_DB || 'scrimlog');

export const jogadores = db.collection('jogadores');
export const campeoes = db.collection('campeoes');
export const modosJogo = db.collection('modosJogo');
export const itens = db.collection('itens');
export const feiticos = db.collection('feiticos');
export const runas = db.collection('runas');
export const caminhosRuna = db.collection('caminhosRuna');
export const paginasRunas = db.collection('paginasRunas');
export const partidas = db.collection('partidas');
export const contadores = db.collection('contadores');
