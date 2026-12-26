import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateBall } from '../src/services/ball.service.js';
import { signToken } from '../src/services/token.service.js';
import { createSimulator } from '../src/simulator/simulator.js';

// Separate matches, so tests never touch the demo
const id = `test-${Date.now()}`;
const simId = `${id}-sim`;
const users = [];
let server, base;

const createMatch = (matchId, extra = {}) =>
  prisma.match.create({ data: { id: matchId, teamA: 'A', teamB: 'B', ...extra } });

async function tokenFor(role) {
  const user = await prisma.user.create({
    data: { email: `${role}-${id}@test.local`, name: role, passwordHash: 'unused', role },
  });
  users.push(user.id);
  return signToken(user);
}

const simulate = (token, body = {}) =>
  fetch(`${base}/api/matches/${id}/simulate`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });

const get = async (path) => {
  const res = await fetch(`${base}/api/matches${path}`);
  return { status: res.status, body: await res.json() };
};

before(async () => {
  await createMatch(id);
  await createMatch(simId);
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await prisma.match.deleteMany({ where: { id: { startsWith: id } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test('only admins can simulate', async () => {
  assert.equal((await simulate(null)).status, 401);
  assert.equal((await simulate(await tokenFor('FAN'))).status, 403);
  const res = await simulate(await tokenFor('ADMIN'), { count: 3 });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).balls.length, 3);
});

test('concurrent deliveries get unique, gapless sequence numbers', async () => {
  await Promise.all(Array.from({ length: 10 }, () => generateBall(id)));
  const { body } = await get(`/${id}/balls`);
  assert.deepEqual(body.balls.map((b) => b.seq), Array.from({ length: 13 }, (_, i) => i + 1));
});

test('since returns only later balls, in ascending order', async () => {
  const { body } = await get(`/${id}/balls?since=10`);
  assert.deepEqual(body.balls.map((b) => b.seq), [11, 12, 13]);
  assert.equal((await get(`/${id}/balls?since=abc`)).status, 400);
  assert.equal((await get('/nope/balls')).status, 404);
});

test('the scoreboard matches the stored balls', async () => {
  const { body: feed } = await get(`/${id}/balls`);
  const { body } = await get(`/${id}`);
  const total = feed.balls.reduce((sum, b) => sum + b.runs + b.extras, 0);
  assert.equal(body.match.innings[0].runs, total);
  assert.equal(body.match.lastSeq, 13);
  const list = await get('');
  assert.ok(list.body.matches.some((m) => m.id === id));
});

test('innings change over and the match loops without resetting seq', async () => {
  const loopId = `${id}-loop`;
  await createMatch(loopId, { oversPerInnings: 1 });
  const dot = () => 0; // always a legal dot ball
  const balls = [];
  for (let i = 0; i < 13; i += 1) balls.push(await generateBall(loopId, dot));
  assert.deepEqual(
    [balls[5], balls[6], balls[12]].map((b) => [b.seq, b.cycle, b.innings, b.over, b.ballInOver]),
    [[6, 1, 1, 1, 6], [7, 1, 2, 1, 1], [13, 2, 1, 1, 1]],
  );
});

test('only one simulator runs, and a standby takes over', async () => {
  const options = { matchId: simId, intervalMs: 100 };
  const first = createSimulator(options);
  const second = createSimulator(options);
  try {
    first.start();
    await sleep(300);
    second.start();
    await sleep(300);
    assert.equal(first.isLeader(), true);
    assert.equal(second.isLeader(), false);
    await first.stop();
    await sleep(400);
    assert.equal(second.isLeader(), true);
  } finally {
    await first.stop();
    await second.stop();
  }
  assert.ok((await prisma.ball.count({ where: { matchId: simId } })) > 3);
});
