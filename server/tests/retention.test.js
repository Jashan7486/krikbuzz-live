import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db/prisma.js';
import { generateBall, pruneBalls } from '../src/services/ball.service.js';

const id = `keep-${Date.now()}`;

after(async () => {
  await prisma.match.delete({ where: { id } });
  await prisma.$disconnect();
});

test('pruning removes only old replays and never reuses seq', async () => {
  await prisma.match.create({ data: { id, teamA: 'A', teamB: 'B', oversPerInnings: 1 } });
  const dot = () => 0;
  for (let i = 0; i < 15; i += 1) await generateBall(id, dot); // 12 per replay
  assert.equal(await pruneBalls(id, 0), 0);
  await pruneBalls(id, 5);
  const left = await prisma.ball.findMany({ where: { matchId: id }, orderBy: { seq: 'asc' } });
  assert.deepEqual(left.map((b) => b.seq), [11, 12, 13, 14, 15]);
  await pruneBalls(id, 1);
  assert.equal(await prisma.ball.count({ where: { matchId: id, cycle: 2 } }), 3);
  assert.equal((await generateBall(id, dot)).seq, 16);
});
