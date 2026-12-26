import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db/prisma.js';

let server;
let base;

before(async () => {
  server = createApp().listen(0); // 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  server.close();
  await prisma.$disconnect();
});

test('GET /api/health returns the exact contract', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('GET /api/health/db reaches PostgreSQL', async () => {
  const res = await fetch(`${base}/api/health/db`);
  assert.equal(res.status, 200);
});

test('unknown routes return a JSON 404', async () => {
  const res = await fetch(`${base}/api/nope`);
  assert.equal(res.status, 404);
  assert.deepEqual(await res.json(), { error: 'Route not found' });
});

test('the demo match is seeded', async () => {
  const match = await prisma.match.findUnique({ where: { id: 'demo' } });
  assert.ok(match, 'run: npm run db:seed');
});
