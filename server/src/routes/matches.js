import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { createMatchLimiter } from '../middleware/rateLimit.js';
import { matchParams, recentQuery, searchQuery } from '../validation/matchSchemas.js';
import { createMatchBody } from '../validation/createMatchSchema.js';
import * as matchService from '../services/matchService.js';

const router = Router();

router.get('/', validate('query', searchQuery), async (req, res) => {
  res.json(await matchService.searchMatches(req.valid.query));
});

router.post(
  '/',
  createMatchLimiter,
  validate('body', createMatchBody, 'Dados da partida inválidos.'),
  async (req, res) => {
    const matchId = await matchService.createMatch(req.valid.body);
    res.status(201).location(`/api/matches/${matchId}`).json({ matchId });
  },
);

// Declared before /:id so "recent" is not read as an id.
router.get('/recent', validate('query', recentQuery), async (req, res) => {
  res.json(await matchService.getRecentMatches(req.valid.query.limit));
});

router.get('/:id', validate('params', matchParams), async (req, res) => {
  res.json(await matchService.getMatch(req.valid.params.id));
});

export default router;
