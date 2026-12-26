import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';
import { authenticate, requireAdmin } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/error.js';

const email = `auth-${Date.now()}@test.local`;
const password = 'correct-horse-1';
let server, adminServer, base, adminUrl, token;

const listen = async (app) => {
  const s = app.listen(0);
  await new Promise((resolve) => s.once('listening', resolve));
  return s;
};

const post = (path, body) =>
  fetch(`${base}/api/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const withToken = (url, value) =>
  fetch(url, { headers: { authorization: `Bearer ${value}` } });

before(async () => {
  server = await listen(createApp());
  base = `http://localhost:${server.address().port}`;

  // A test-only route to exercise requireAdmin before real admin routes exist
  const app = express();
  app.get('/admin', authenticate, requireAdmin, (req, res) => res.json({ ok: true }));
  app.use(errorHandler);
  adminServer = await listen(app);
  adminUrl = `http://localhost:${adminServer.address().port}/admin`;
});

after(async () => {
  server.close();
  adminServer.close();
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test('signup returns a token and a fan user, ignoring a requested role', async () => {
  const res = await post('signup', { email, password, name: 'Test Fan', role: 'admin' });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.ok(body.token);
  assert.equal(body.user.role, 'fan');
  assert.equal(body.user.passwordHash, undefined);
  token = body.token;
});

test('the password is stored as a bcrypt hash', async () => {
  const user = await prisma.user.findUnique({ where: { email } });
  assert.match(user.passwordHash, /^\$2[aby]\$12\$/);
});

test('a duplicate email (any letter case) returns 409', async () => {
  const res = await post('signup', { email: email.toUpperCase(), password, name: 'Again' });
  assert.equal(res.status, 409);
});

test('invalid signup data returns 400', async () => {
  const res = await post('signup', { email: 'nope', password: '123', name: '' });
  assert.equal(res.status, 400);
});

test('login works, and wrong password or unknown email look the same', async () => {
  const good = await post('login', { email, password });
  assert.equal(good.status, 200);
  assert.ok((await good.json()).token);

  const wrong = await post('login', { email, password: 'wrong-password' });
  const unknown = await post('login', { email: 'ghost@test.local', password });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(await wrong.json(), await unknown.json());
});

test('protected routes require a genuine, unexpired token', async () => {
  const me = `${base}/api/auth/me`;
  assert.equal((await fetch(me)).status, 401);
  assert.equal((await withToken(me, token)).status, 200);

  const forged = jwt.sign({ sub: 'x', role: 'admin' }, 'some-other-secret-of-enough-length');
  assert.equal((await withToken(me, forged)).status, 401);

  const expired = jwt.sign({ sub: 'x', exp: 1 }, process.env.JWT_SECRET);
  assert.equal((await withToken(me, expired)).status, 401);
});

test('fans get 403 on admin routes, promoted admins get 200', async () => {
  assert.equal((await fetch(adminUrl)).status, 401);
  assert.equal((await withToken(adminUrl, token)).status, 403);
  await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
  assert.equal((await withToken(adminUrl, token)).status, 200);
});
