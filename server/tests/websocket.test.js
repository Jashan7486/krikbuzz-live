import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { prisma } from '../src/db/prisma.js';
import { generateBall } from '../src/services/ball.service.js';
import { attachWebSockets } from '../src/websocket/server.js';

const prefix = `ws-${Date.now()}`;
const listenerName = prefix;
const server = createServer();
const sockets = [];
let realtime, base, count = 0;

async function newMatch() {
  const id = `${prefix}-${++count}`;
  await prisma.match.create({ data: { id, teamA: 'A', teamB: 'B' } });
  return id;
}

function connect(matchId, since = 0) {
  const socket = new WebSocket(`${base}/ws?matchId=${matchId}&since=${since}`);
  const messages = [];
  socket.on('message', (data) => messages.push({ ...JSON.parse(data), at: Date.now() }));
  sockets.push(socket);
  return { socket, messages, seqs: () => messages.map((m) => m.seq) };
}

const opened = (c) => new Promise((resolve) => c.socket.once('open', resolve));

async function until(condition, ms = 5000) {
  const end = Date.now() + ms;
  while (!condition()) {
    if (Date.now() > end) assert.fail('Timed out');
    await sleep(20);
  }
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const bowl = async (matchId, n) => {
  for (let i = 0; i < n; i += 1) await generateBall(matchId);
};

before(async () => {
  realtime = attachWebSockets(server, { listenerName });
  await realtime.ready;
  await new Promise((resolve) => server.listen(0, resolve));
  base = `ws://localhost:${server.address().port}`;
});

after(async () => {
  sockets.forEach((s) => s.terminate());
  await realtime.close();
  server.close();
  await prisma.match.deleteMany({ where: { id: { startsWith: prefix } } });
  await prisma.$disconnect();
});

test('replays from since, then delivers live balls', async () => {
  const id = await newMatch();
  await bowl(id, 5);
  const fan = connect(id, 2);
  await until(() => fan.messages.length === 3);
  await bowl(id, 2);
  await until(() => fan.messages.length === 5);
  assert.deepEqual(fan.seqs(), range(3, 7));
  assert.ok(fan.messages.every((m) => m.type === 'ball'));
});

test('a reconnecting fan gets exactly the missed balls', async () => {
  const id = await newMatch();
  const first = connect(id);
  await opened(first);
  await bowl(id, 3);
  await until(() => first.messages.length === 3);
  first.socket.terminate();
  await bowl(id, 4);
  const second = connect(id, 3);
  await until(() => second.messages.length === 4);
  await sleep(100);
  assert.deepEqual(second.seqs(), range(4, 7));
});

test('joining while balls are being bowled loses and repeats nothing', async () => {
  const id = await newMatch();
  await bowl(id, 10);
  const fans = [];
  const bowling = Promise.all([bowl(id, 20), bowl(id, 20)]); // two writers
  for (let i = 0; i < 10; i += 1) {
    fans.push(connect(id));
    await sleep(15);
  }
  await bowling;
  await until(() => fans.every((f) => f.messages.length >= 50));
  await sleep(200);
  for (const fan of fans) assert.deepEqual(fan.seqs(), range(1, 50));
});

test('50 clients each receive every ball within one second', async () => {
  const id = await newMatch();
  const fans = Array.from({ length: 50 }, () => connect(id));
  await Promise.all(fans.map(opened));
  await sleep(300);
  for (let n = 1; n <= 5; n += 1) {
    const start = Date.now();
    await generateBall(id);
    await until(() => fans.every((f) => f.messages.length === n), 1000);
    assert.ok(fans.every((f) => f.messages[n - 1].at - start < 1000));
  }
});

test('balls bowled while the listener is down still arrive', async () => {
  const id = await newMatch();
  const fan = connect(id);
  await opened(fan);
  await sleep(200);
  await prisma.$queryRaw`SELECT pg_terminate_backend(pid) FROM pg_stat_activity
    WHERE application_name = ${listenerName}`;
  await bowl(id, 2);
  await until(() => fan.messages.length === 2);
  assert.deepEqual(fan.seqs(), [1, 2]);
});

test('bad requests are closed', async () => {
  for (const [matchId, since] of [['missing', 0], [`${prefix}-1`, 'abc'], ['', 0]]) {
    const { socket } = connect(matchId, since);
    const code = await new Promise((resolve) => socket.once('close', resolve));
    assert.equal(code, 1008);
  }
});
