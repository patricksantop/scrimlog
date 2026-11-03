import { Router } from 'express';
import { checkHealth } from '../services/healthService.js';

const router = Router();

router.get('/', async (req, res) => {
  const health = await checkHealth();
  res.status(health.status === 'ok' ? 200 : 503).json(health);
});

export default router;
