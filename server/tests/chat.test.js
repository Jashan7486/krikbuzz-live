import 'dotenv/config';
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { signToken } from '../src/services/token.service.js';
import { attachWebSockets } from '../src/websocket/server.js';

// Groq is faked, so tests use no quota and need no key
const realFetch = globalThis.fetch;
let reply, calls;
env.GROQ_API_KEY = 'test-key';
globalThis.fetch = (url, options) => {
  if (!String(url).startsWith('https://api.groq.com')) return realFetch(url, options);
  calls.push(JSON.parse(options.body));
  return reply();
};
const answer = (content, status = 200) => async () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

const id = `chat-${Date.now()}`;
const users = [];
let server, realtime, base, port, count = 0;

async function fan() {
  const name = `Fan ${++count}`;
  const user = await prisma.user.create({
    data: { email: `${count}-${id}@test.local`, name, passwordHash: 'unused' },
  });
  users.push(user.id);
  return signToken(user);
}

const send = (token, text, matchId = id) =>
  fetch(`${base}/api/matches/${matchId}/chat`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ text }),
  });

const stored = () => prisma.chatMessage.count({ where: { matchId: id } });

before(async () => {
  await prisma.match.create({ data: { id, teamA: 'A', teamB: 'B' } });
  server = createServer(createApp());
  realtime = attachWebSockets(server, { listenerName: id });
  await realtime.ready;
  await new Promise((resolve) => server.listen(0, resolve));
  port = server.address().port;
  base = `http://localhost:${port}`;
});

beforeEach(() => {
  calls = [];
  reply = answer('{"abusive":false}');
});

after(async () => {
  globalThis.fetch = realFetch;
  await realtime.close();
  server.close();
  await prisma.match.delete({ where: { id } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test('needs a login, some text and a real match', async () => {
  const token = await fan();
  assert.equal((await send(null, 'hi')).status, 401);
  assert.equal((await send(token, '   ')).status, 400);
  assert.equal((await send(token, 'x'.repeat(301))).status, 400);
  assert.equal((await send(token, 'hi', 'missing')).status, 404);
  assert.equal(calls.length, 0);
});

test('a clean message is stored and reaches connected fans', async () => {
  const socket = new WebSocket(`ws://localhost:${port}/ws?matchId=${id}&since=0`);
  const messages = [];
  socket.on('message', (data) => messages.push(JSON.parse(data)));
  await new Promise((resolve) => socket.once('open', resolve));
  await sleep(200);

  const res = await send(await fan(), 'What a shot!');
  assert.equal(res.status, 201);
  await sleep(300);
  const chat = messages.find((m) => m.type === 'chat');
  assert.equal(chat.message.text, 'What a shot!');
  assert.equal(chat.message.email, undefined);
  const history = await (await fetch(`${base}/api/matches/${id}/chat`)).json();
  assert.equal(history.messages.at(-1).text, 'What a shot!');
  socket.terminate();
});

test('abusive messages get 422 and are not stored', async () => {
  reply = answer('{"abusive":true}');
  const before = await stored();
  assert.equal((await send(await fan(), 'abuse')).status, 422);
  assert.equal(await stored(), before);
});

test('any moderation failure rejects the message', async () => {
  const token = await fan();
  const before = await stored();
  const failures = [
    answer('', 429),
    answer('not json'),
    answer('{"abusive":"no"}'),
    async () => { throw new Error('network down'); },
  ];
  for (const failure of failures) {
    reply = failure;
    assert.equal((await send(token, 'hello')).status, 503);
  }
  assert.equal(await stored(), before);
});

test('the sixth message within 10 seconds gets 429', async () => {
  const token = await fan();
  const statuses = [];
  for (let i = 0; i < 6; i += 1) statuses.push((await send(token, `msg ${i}`)).status);
  assert.deepEqual(statuses, [201, 201, 201, 201, 201, 429]);
  assert.equal(calls.length, 5); // the blocked one used no AI quota
  assert.equal((await send(await fan(), 'another user')).status, 201);
});
