import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import healthRouter from './routes/health.js';
import lookupsRouter from './routes/lookups.js';
import matchesRouter from './routes/matches.js';
import playersRouter from './routes/players.js';
import statsRouter from './routes/stats.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

export const app = express();
// Render puts one proxy in front of the app; trust it so req.ip (and the rate limit) sees the
// real client address.
app.set('trust proxy', 1);
app.use(helmet());
app.use(requestLogger);
app.use(express.json({ limit: '100kb' }));

const api = express.Router();
api.use('/health', healthRouter);
api.use('/lookups', lookupsRouter);
api.use('/matches', matchesRouter);
api.use('/players', playersRouter);
api.use('/stats', statsRouter);
app.use('/api', api);
app.use('/api', notFound);

// In production Express serves the built client, with an SPA fallback for non-API routes.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);
