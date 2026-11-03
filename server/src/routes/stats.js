import { Router } from 'express';
import * as statsService from '../services/statsService.js';

const router = Router();

router.get('/highlights', async (req, res) => {
  res.json(await statsService.getHighlights());
});

export default router;
