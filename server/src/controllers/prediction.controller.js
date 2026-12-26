import * as predictions from '../services/prediction.service.js';
import { leaderboard } from '../services/leaderboard.service.js';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';

export async function create(req, res) {
  const prediction = await predictions.createPrediction(req.user.id, req.params.id, req.body);
  res.status(201).json({ prediction });
}

export async function mine(req, res) {
  res.json(await predictions.myPredictions(req.user.id, req.params.id));
}

export async function board(req, res) {
  const match = await prisma.match.findUnique({ where: { id: req.params.id } });
  if (!match) throw new HttpError(404, 'Match not found');
  res.json({ leaderboard: await leaderboard(match.id) });
}
