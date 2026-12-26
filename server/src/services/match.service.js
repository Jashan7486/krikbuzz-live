import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { SQUADS, bowlerFor } from '../simulator/squads.js';
import { summarise, isInningsComplete, battingState, playerStats } from './scoring.service.js';
import { toPublicBall } from './ball.service.js';

async function findMatch(id) {
  const match = await prisma.match.findUnique({ where: { id } });
  if (!match) throw new HttpError(404, 'Match not found');
  return match;
}

// Many fans ask for the score just after each ball. Requests for the same
// ball share one calculation
const cache = new Map();

function scoreboard(match) {
  const key = `${match.cycle}:${match.lastSeq}`;
  const hit = cache.get(match.id);
  if (hit?.key === key) return hit.value;
  const value = buildScoreboard(match);
  cache.set(match.id, { key, value });
  value.catch(() => cache.delete(match.id));
  return value;
}

async function buildScoreboard(match) {
  // One query, so innings, totals and recent balls always agree
  const balls = await prisma.ball.findMany({
    where: { matchId: match.id, cycle: match.cycle },
    orderBy: { seq: 'asc' },
  });
  const teams = [match.teamA, match.teamB];
  const innings = [1, 2]
    .map((number) => ({ number, list: balls.filter((b) => b.innings === number) }))
    .filter(({ list }) => list.length)
    .map(({ number, list }) => ({
      innings: number,
      team: teams[number - 1],
      ...summarise(list),
      ...playerStats(list),
    }));

  const latest = balls.at(-1);
  const current = balls.filter((b) => b.innings === latest?.innings);
  const target = latest?.innings === 2 ? innings[0].runs + 1 : null;

  let crease = null;
  if (latest && !isInningsComplete(summarise(current), match.oversPerInnings, target)) {
    const over = Math.floor(summarise(current).legalBalls / 6) + 1;
    crease = {
      ...battingState(current, SQUADS[latest.innings - 1]),
      bowler: bowlerFor(SQUADS[2 - latest.innings], over),
    };
  }

  return {
    id: match.id,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    oversPerInnings: match.oversPerInnings,
    cycle: match.cycle,
    lastSeq: latest?.seq ?? match.lastSeq,
    target,
    innings,
    crease, // null before the first ball and between innings
    recentBalls: current.slice(-12).map(toPublicBall),
  };
}

export async function listMatches() {
  const matches = await prisma.match.findMany({ orderBy: { createdAt: 'asc' } });
  return Promise.all(matches.map(scoreboard));
}

export async function getMatch(id) {
  return scoreboard(await findMatch(id));
}

const BATCH = 1000;

// The demo never ends, so history can be huge. Read it in batches rather than
// all at once
export async function ballsSince(matchId, since) {
  await findMatch(matchId);
  return (async function* batches() {
    let last = since;
    let balls;
    do {
      balls = await prisma.ball.findMany({
        where: { matchId, seq: { gt: last } },
        include: { commentary: { select: { text: true, source: true } } },
        orderBy: { seq: 'asc' },
        take: BATCH,
      });
      if (balls.length) yield balls.map(toPublicBall);
      last = balls.at(-1)?.seq;
    } while (balls.length === BATCH);
  })();
}
