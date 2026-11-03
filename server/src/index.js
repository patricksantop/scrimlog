import './loadEnv.js';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import healthRouter from './routes/health.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
app.use(express.json({ limit: '100kb' }));

const api = express.Router();
api.use('/health', healthRouter);
app.use('/api', api);
app.use('/api', notFound);

// In production Express serves the built client, with an SPA fallback for non-API routes.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Scrimlog server listening on http://localhost:${port}`));

export default app;
