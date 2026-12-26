import { summarise, isInningsComplete } from './scoring.service.js';

// Makes anyone else who needs this match row wait until we commit
export async function lockMatch(tx, matchId) {
  await tx.$queryRaw`SELECT id FROM "Match" WHERE id = ${matchId} FOR UPDATE`;
  return tx.match.findUnique({ where: { id: matchId } });
}

const inningsBalls = (tx, matchId, cycle, innings) =>
  tx.ball.findMany({ where: { matchId, cycle, innings }, orderBy: { seq: 'asc' } });

// Where the NEXT delivery belongs. The demo loops forever
export async function currentPosition(tx, match) {
  let { cycle, currentInnings: innings } = match;
  const targetFor = async () =>
    innings === 2
      ? summarise(await inningsBalls(tx, match.id, cycle, 1)).runs + 1
      : null;

  let balls = await inningsBalls(tx, match.id, cycle, innings);
  let target = await targetFor();

  if (isInningsComplete(summarise(balls), match.oversPerInnings, target)) {
    if (innings === 1) innings = 2;
    else [cycle, innings] = [cycle + 1, 1];
    balls = [];
    target = await targetFor();
  }
  return { cycle, innings, balls, target };
}
