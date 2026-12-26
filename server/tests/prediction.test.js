import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { createServer } from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateBall } from '../src/services/ball.service.js';
import { pointsFor } from '../src/services/points.service.js';
import { signToken } from '../src/services/token.service.js';
import { attachWebSockets } from '../src/websocket/server.js';

const prefix = `pred-${Date.now()}`;
const users = [];
const dot = () => 0; // legal ball, no runs
const wicket = () => 0.9;
let server, realtime, base, port, count = 0;

async function newMatch(extra = {}) {
  const id = `${prefix}-${++count}`;
  await prisma.match.create({ data: { id, teamA: 'A', teamB: 'B', ...extra } });
  return id;
}

async function fan(name) {
  const user = await prisma.user.create({
    data: { email: `${name}-${prefix}@test.local`, name, passwordHash: 'unused' },
  });
  users.push(user.id);
  return signToken(user);
}

const predict = (token, matchId, body) =>
  fetch(`${base}/api/matches/${matchId}/predictions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });

const board = async (matchId) =>
  (await (await fetch(`${base}/api/matches/${matchId}/leaderboard`)).json()).leaderboard;

const bowl = async (matchId, n, rng = dot) => {
  for (let i = 0; i < n; i += 1) await generateBall(matchId, rng);
};

before(async () => {
  server = createServer(createApp());
  realtime = attachWebSockets(server, { listenerName: prefix });
  await realtime.ready;
  await new Promise((resolve) => server.listen(0, resolve));
  port = server.address().port;
  base = `http://localhost:${port}`;
});

after(async () => {
  await realtime.close();
  server.close();
  await prisma.match.deleteMany({ where: { id: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test('points: exact 10, adjacent 3, otherwise 0', () => {
  assert.equal(pointsFor('0-5', 5), 10);
  assert.equal(pointsFor('6-10', 5), 3);
  assert.equal(pointsFor('11+', 5), 0);
  assert.equal(pointsFor('6-10', 10), 10);
  assert.equal(pointsFor('0-5', 11), 0);
  assert.equal(pointsFor('6-10', 11), 3);
});

test('login and valid input are required', async () => {
  const id = await newMatch();
  const token = await fan('Val');
  const body = { innings: 1, over: 1, bucket: '0-5' };
  assert.equal((await predict(null, id, body)).status, 401);
  assert.equal((await predict(token, id, { ...body, bucket: '5-9' })).status, 400);
  assert.equal((await predict(token, id, { ...body, innings: 3 })).status, 400);
  assert.equal((await predict(token, id, { ...body, over: 21 })).status, 400);
  assert.equal((await predict(token, 'missing', body)).status, 404);
  assert.equal((await predict(token, id, body)).status, 201);
});

test('an over locks as soon as its first ball is bowled, even a wide', async () => {
  const id = await newMatch();
  const token = await fan('Lock');
  await bowl(id, 1, () => 0.94); // wide
  const locked = await predict(token, id, { innings: 1, over: 1, bucket: '0-5' });
  assert.equal(locked.status, 409);
  const next = await predict(token, id, { innings: 1, over: 2, bucket: '0-5' });
  assert.equal(next.status, 201);
});

test('simultaneous duplicate predictions store exactly one', async () => {
  const id = await newMatch();
  const token = await fan('Dup');
  const body = { innings: 1, over: 3, bucket: '6-10' };
  const results = await Promise.all(Array.from({ length: 5 }, () => predict(token, id, body)));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
  assert.equal(await prisma.prediction.count({ where: { matchId: id } }), 1);
});

test('scores when the over completes, orders the board and pushes it live', async () => {
  const id = await newMatch();
  for (const [name, bucket] of [['Zed', '11+'], ['Mid', '6-10'], ['Ace', '0-5']]) {
    await predict(await fan(name), id, { innings: 1, over: 1, bucket });
  }
  const socket = new WebSocket(`ws://localhost:${port}/ws?matchId=${id}&since=0`);
  const messages = [];
  socket.on('message', (data) => messages.push(JSON.parse(data)));
  await new Promise((resolve) => socket.once('open', resolve));
  await sleep(200);

  await bowl(id, 5);
  assert.deepEqual((await board(id)).map((r) => r.points), [0, 0, 0]);
  await bowl(id, 1);

  const rows = await board(id);
  assert.deepEqual(
    rows.map((r) => [r.rank, r.name, r.points]),
    [[1, 'Ace', 10], [2, 'Mid', 3], [3, 'Zed', 0]],
  );
  assert.equal(rows[0].email, undefined);
  await sleep(300);
  const pushed = messages.find((m) => m.type === 'leaderboard');
  assert.equal(pushed.leaderboard[0].name, 'Ace');
  socket.terminate();
});

test('an innings that ends mid-over still scores that over', async () => {
  const id = await newMatch({ oversPerInnings: 2 });
  await predict(await fan('AllOut'), id, { innings: 1, over: 2, bucket: '0-5' });
  await bowl(id, 10, wicket); // tenth wicket falls at 1.4
  assert.equal((await board(id))[0].points, 10);
});

test('after the match ends, predictions belong to the next cycle', async () => {
  const id = await newMatch({ oversPerInnings: 1 });
  const token = await fan('Loop');
  await bowl(id, 12);
  const res = await predict(token, id, { innings: 1, over: 1, bucket: '0-5' });
  assert.equal(res.status, 201);
  assert.equal((await res.json()).prediction.cycle, 2);
});
