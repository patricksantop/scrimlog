import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { playerListQuery, playerParams } from '../validation/playerSchemas.js';
import * as playerService from '../services/playerService.js';

const router = Router();

router.get('/', validate('query', playerListQuery), async (req, res) => {
  res.json(await playerService.listPlayers(req.valid.query.q));
});

router.get('/:id', validate('params', playerParams), async (req, res) => {
  res.json(await playerService.getPlayerProfile(req.valid.params.id));
});

export default router;
