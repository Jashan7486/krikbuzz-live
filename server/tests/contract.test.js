import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateBall } from '../src/services/ball.service.js';

// Calls every required endpoint and checks its request and response shape.
// Groq is faked: no quota used
const realFetch = globalThis.fetch;
env.GROQ_API_KEY = 'test-key';
globalThis.fetch = (url, options) => {
  if (!String(url).startsWith('https://api.groq.com')) return realFetch(url, options);
  const content = JSON.stringify({ abusive: false, factIds: ['score.1'], asksForPrediction: false });
  return Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] })));
};

const id = `contract-${Date.now()}`;
const email = `${id}@test.local`;
let server, base, token;

before(async () => {
  await prisma.match.create({ data: { id, teamA: 'A', teamB: 'B' } });
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  globalThis.fetch = realFetch;
  server.close();
  await prisma.match.delete({ where: { id } });
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

async function call(method, path, body, auth = token) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...(auth && { authorization: `Bearer ${auth}` }),
    },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test('health', async () => {
  assert.deepEqual((await call('GET', '/health')).body, { status: 'ok' });
});

test('signup and login return { token, user }', async () => {
  const account = { email, password: 'password123', name: 'Contract' };
  const signup = await call('POST', '/auth/signup', account);
  const login = await call('POST', '/auth/login', { email, password: account.password });
  for (const res of [signup, login]) {
    assert.ok(res.status === 200 || res.status === 201);
    assert.deepEqual(Object.keys(res.body).sort(), ['token', 'user']);
  }
  token = login.body.token;
});

test('matches and balls', async () => {
  assert.equal((await call('GET', '/matches')).status, 200);
  assert.deepEqual((await call('GET', `/matches/${id}/balls?since=0`)).body, { balls: [] });
});

test('predictions, leaderboard, chat and ask', async () => {
  const prediction = { innings: 1, over: 2, bucket: '0-5' };
  assert.equal((await call('POST', `/matches/${id}/predictions`, prediction)).status, 201);
  assert.equal((await call('GET', `/matches/${id}/leaderboard`)).status, 200);
  assert.equal((await call('POST', `/matches/${id}/chat`, { text: 'hello' })).status, 201);
  await generateBall(id);
  const ask = await call('POST', `/matches/${id}/ask`, { question: 'What is the score?' });
  assert.equal(ask.status, 200);
  assert.deepEqual(Object.keys(ask.body), ['answer']);
});

test('a long history is returned complete and in order', async () => {
  const base_ = {
    matchId: id, cycle: 1, innings: 1, over: 1, ballInOver: 1,
    batsman: 'A', nonStriker: 'B', bowler: 'C', runs: 0, isLegal: true,
  };
  await prisma.ball.createMany({
    data: Array.from({ length: 2500 }, (_, i) => ({ ...base_, seq: i + 2 })),
  });
  const { body } = await call('GET', `/matches/${id}/balls?since=1`);
  assert.equal(body.balls.length, 2500);
  assert.ok(body.balls.every((ball, i) => ball.seq === i + 2));
});

test('protected endpoints reject missing tokens; simulate rejects fans', async () => {
  for (const path of ['predictions', 'chat', 'ask', 'simulate']) {
    assert.equal((await call('POST', `/matches/${id}/${path}`, {}, null)).status, 401);
  }
  assert.equal((await call('POST', `/matches/${id}/simulate`, {})).status, 403);
});

test('bad JSON and oversized bodies are refused cleanly', async () => {
  assert.equal((await call('POST', '/auth/login', '{bad')).status, 400);
  assert.equal((await call('POST', '/auth/login', { email: 'x'.repeat(20000) })).status, 413);
});
