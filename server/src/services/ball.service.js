import { EventEmitter } from 'node:events';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { SQUADS, bowlerFor } from '../simulator/squads.js';
import { randomOutcome } from '../simulator/outcomes.js';
import { publishBall, publishLeaderboard } from '../websocket/pubsub.js';
import { summarise, isInningsComplete, battingState } from './scoring.service.js';
import { lockMatch, currentPosition } from './position.service.js';
import { scoreOver } from './points.service.js';

// The server subscribes its commentator here. Listeners run after the commit
export const ballEvents = new EventEmitter();

export const toPublicBall = ({ id, ...ball }) => ball;

// Creates exactly one delivery. Used by the simulator and the admin endpoint
export async function generateBall(matchId, rng) {
  const ball = await prisma.$transaction(async (tx) => {
    const match = await lockMatch(tx, matchId);
    if (!match) throw new HttpError(404, 'Match not found');

    const { cycle, innings, balls, target } = await currentPosition(tx, match);
    const { legalBalls } = summarise(balls);
    const over = Math.floor(legalBalls / 6) + 1;
    const { striker, nonStriker } = battingState(balls, SQUADS[innings - 1]);
    const outcome = randomOutcome(rng);
    const seq = match.lastSeq + 1;

    await tx.match.update({
      where: { id: matchId },
      data: { lastSeq: seq, cycle, currentInnings: innings },
    });

    const created = await tx.ball.create({
      data: {
        matchId, seq, cycle, innings, over,
        ballInOver: (legalBalls % 6) + 1,
        batsman: striker,
        nonStriker,
        bowler: bowlerFor(SQUADS[2 - innings], over),
        dismissedPlayer: outcome.isWicket ? striker : null,
        ...outcome,
      },
    });
    await publishBall(tx, matchId);

    // An over is finished after 6 legal balls, or when the innings ends
    const all = [...balls, created];
    const summary = summarise(all);
    const overDone = created.isLegal && summary.legalBalls % 6 === 0;
    if (overDone || isInningsComplete(summary, match.oversPerInnings, target)) {
      const { runs } = summarise(all.filter((b) => b.over === over));
      const scored = await scoreOver(tx, { matchId, cycle, innings, over }, runs);
      if (scored) await publishLeaderboard(tx, matchId);
    }
    return created;
  });

  const publicBall = toPublicBall(ball);
  ballEvents.emit('ball', publicBall); // nothing waits for the listeners
  return publicBall;
}

// Deletes old balls (their commentary goes with them). The replay being played
// is never touched, so the scoreboard stays correct
export async function pruneBalls(matchId, keep) {
  if (!keep) return 0;
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  const { count } = await prisma.ball.deleteMany({
    where: { matchId, cycle: { lt: match.cycle }, seq: { lte: match.lastSeq - keep } },
  });
  return count;
}
