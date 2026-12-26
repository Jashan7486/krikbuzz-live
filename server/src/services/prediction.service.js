import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { lockMatch, currentPosition } from './position.service.js';
import { TO_DB, BUCKETS } from './points.service.js';

const toPublic = ({ userId, bucket, ...p }) => ({
  ...p,
  bucket: BUCKETS.find((b) => TO_DB[b] === bucket),
});

// An over has started once any delivery (even a wide) has been bowled in it
const lastStartedOver = (position) => position.balls.at(-1)?.over ?? 0;

export async function createPrediction(userId, matchId, { innings, over, bucket }) {
  try {
    const prediction = await prisma.$transaction(async (tx) => {
      // Same row lock as ball creation: a ball cannot start the over while we check
      const match = await lockMatch(tx, matchId);
      if (!match) throw new HttpError(404, 'Match not found');
      if (over > match.oversPerInnings) {
        throw new HttpError(400, `over must be 1 to ${match.oversPerInnings}`);
      }

      const position = await currentPosition(tx, match);
      const started = innings < position.innings
        || (innings === position.innings && over <= lastStartedOver(position));
      if (started) throw new HttpError(409, 'Predictions are locked for this over');

      return tx.prediction.create({
        data: { userId, matchId, cycle: position.cycle, innings, over, bucket: TO_DB[bucket] },
      });
    });
    return toPublic(prediction);
  } catch (error) {
    // The unique constraint is the final guard against duplicates
    if (error.code === 'P2002') throw new HttpError(409, 'You already predicted this over');
    throw error;
  }
}

export async function myPredictions(userId, matchId) {
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) throw new HttpError(404, 'Match not found');
    const position = await currentPosition(tx, match);

    let next = { innings: position.innings, over: lastStartedOver(position) + 1 };
    if (next.over > match.oversPerInnings) {
      next = position.innings === 1 ? { innings: 2, over: 1 } : { innings: 1, over: 1 };
    }
    const predictions = await tx.prediction.findMany({
      where: { userId, matchId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return { nextOver: next, predictions: predictions.map(toPublic) };
  });
}
