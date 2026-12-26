import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/db/prisma.js';

const email = `constraint-${Date.now()}@test.local`;

after(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test('the database rejects a duplicate prediction', async () => {
  const user = await prisma.user.create({
    data: { email, name: 'Test', passwordHash: 'not-a-real-hash' },
  });
  const data = {
    userId: user.id, matchId: 'demo', cycle: 1, innings: 1, over: 1, bucket: 'ZERO_TO_FIVE',
  };
  await prisma.prediction.create({ data });
  // P2002 = unique constraint violation
  await assert.rejects(prisma.prediction.create({ data }), { code: 'P2002' });
});

test('the database rejects an impossible ball', async () => {
  await assert.rejects(
    prisma.ball.create({
      data: {
        matchId: 'demo', seq: 999999, cycle: 1, innings: 1, over: 1, ballInOver: 1,
        batsman: 'A', nonStriker: 'B', bowler: 'C', runs: 9, isLegal: true,
      },
    }),
    /Ball_values_check/,
  );
});
