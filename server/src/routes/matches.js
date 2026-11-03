import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { matchParams, recentQuery, searchQuery } from '../validation/matchSchemas.js';
import * as matchService from '../services/matchService.js';

const router = Router();

router.get('/', validate('query', searchQuery), async (req, res) => {
  res.json(await matchService.searchMatches(req.valid.query));
});

// Declared before /:id so "recent" is not read as an id.
router.get('/recent', validate('query', recentQuery), async (req, res) => {
  res.json(await matchService.getRecentMatches(req.valid.query.limit));
});

router.get('/:id', validate('params', matchParams), async (req, res) => {
  res.json(await matchService.getMatch(req.valid.params.id));
});

export default router;
