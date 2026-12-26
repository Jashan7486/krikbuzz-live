import 'dotenv/config';
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { generateBall } from '../src/services/ball.service.js';
import { signToken } from '../src/services/token.service.js';
import { createCommentator, isGrounded, templateLine } from '../src/ai/commentary.js';

// Groq is faked: no quota used
const realFetch = globalThis.fetch;
let reply, sent;
env.GROQ_API_KEY = 'test-key';
globalThis.fetch = (url, options) => {
  if (!String(url).startsWith('https://api.groq.com')) return realFetch(url, options);
  sent.push(JSON.parse(options.body));
  return reply();
};
const answer = (content, status = 200) => async () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
const select = (factIds, asksForPrediction = false) =>
  answer(JSON.stringify({ factIds, asksForPrediction }));

const id = `ai-${Date.now()}`;
const four = () => 0.8; // every ball is a four
const balls = [];
let userId, token, server, base;

before(async () => {
  await prisma.match.create({ data: { id, teamA: 'Reds', teamB: 'Blues' } });
  await prisma.match.create({ data: { id: `${id}-empty`, teamA: 'A', teamB: 'B' } });
  const user = await prisma.user.create({
    data: { email: `${id}@test.local`, name: 'Asker', passwordHash: 'unused' },
  });
  userId = user.id;
  token = signToken(user);
  for (let i = 0; i < 3; i += 1) balls.push(await generateBall(id, four));
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});

beforeEach(() => { sent = []; });

after(async () => {
  globalThis.fetch = realFetch;
  server.close();
  await prisma.match.deleteMany({ where: { id: { startsWith: id } } });
  await prisma.user.delete({ where: { id: userId } });
  await prisma.$disconnect();
});

const ask = async (question, matchId = id, auth = token) => {
  const res = await fetch(`${base}/api/matches/${matchId}/ask`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth && { authorization: `Bearer ${auth}` }) },
    body: JSON.stringify({ question }),
  });
  return { status: res.status, ...(await res.json()) };
};

const commentary = (seq) => prisma.commentary.findFirst({ where: { ball: { matchId: id, seq } } });

test('the grounding check rejects invented details', () => {
  const ball = balls[0];
  assert.ok(isGrounded(`${ball.batsman} finds the boundary off ${ball.bowler}!`, ball));
  assert.equal(isGrounded('A glorious cover drive!', ball), false);
  assert.equal(isGrounded('He carves it over the ropes', ball), false);
  assert.equal(isGrounded('That is a huge six!', ball), false);
  assert.equal(isGrounded('He is out!', ball), false);
  assert.equal(isGrounded('Zaid Mirza watches it go', ball), false);
  assert.equal(isGrounded('That takes him to 50', ball), false);
});

test('commentary uses a good AI line, else the factual template', async () => {
  const commentate = createCommentator({ gapMs: 0 });
  reply = answer(`Four more for ${balls[0].batsman}!`);
  await commentate(balls[0]);
  assert.equal((await commentary(1)).source, 'ai');

  reply = answer('What a cover drive, his fifty!');
  await commentate(balls[1]);
  assert.equal((await commentary(2)).text, templateLine(balls[1]));

  reply = async () => { throw new Error('Groq is down'); };
  await commentate(balls[2]);
  assert.equal((await commentary(3)).source, 'template');
});

test('the balls endpoint includes commentary', async () => {
  const body = await (await fetch(`${base}/api/matches/${id}/balls`)).json();
  assert.equal(body.balls[0].commentary.source, 'ai');
});

test('answers come only from database facts', async () => {
  reply = select(['score.1', 'made-up-id']);
  const res = await ask('What is the score?');
  assert.equal(res.answer, 'Reds (innings 1): 12 for 0 after 0.3 overs.');
  assert.ok(sent[0].messages[1].content.includes('12 for 0'));
});

test('refuses when facts are missing, and labels prediction questions', async () => {
  reply = select([]);
  assert.match((await ask('What is the weather?')).answer, /not have enough/);
  assert.match((await ask('What is the score?', `${id}-empty`)).answer, /not have enough/);
  reply = select(['score.1'], true);
  assert.match((await ask('Will Reds win?')).answer, /^I cannot predict/);
});

test('still answers when Groq is unavailable', async () => {
  reply = answer('', 429);
  assert.match((await ask('Who is the top scorer?')).answer, /Top scorer for Reds: .* with 12 runs/);
  assert.match((await ask('How many wickets have fallen?')).answer, /not lost a wicket/);
  assert.match((await ask('What is the run rate?')).answer, /24\.00/);
  assert.match((await ask('Tell me about the pitch')).answer, /not have enough/);
});

test('ask needs a login and a question', async () => {
  assert.equal((await ask('What is the score?', id, null)).status, 401);
  assert.equal((await ask('')).status, 400);
});
