import { Router } from 'express';
import * as lookupService from '../services/lookupService.js';

const router = Router();

router.get('/', async (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json(await lookupService.getLookups());
});

export default router;
