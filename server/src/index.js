import { createServer } from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './db/prisma.js';
import { createSimulator } from './simulator/simulator.js';
import { attachWebSockets } from './websocket/server.js';
import { ballEvents } from './services/ball.service.js';
import { createCommentator } from './ai/commentary.js';

// One HTTP server carries both the REST API and the WebSockets
const server = createServer(createApp());
const realtime = attachWebSockets(server);

// Commentary is written after each ball is saved; the ball never waits for it
ballEvents.on('ball', createCommentator());

// Runs on the server, whether or not anyone is watching
const simulator = createSimulator({ matchId: 'demo', intervalMs: env.SIM_INTERVAL_MS });

server.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
  if (env.SIM_ENABLED) simulator.start();
});

async function shutdown() {
  await simulator.stop();
  await realtime.close(); // open sockets would stop the server closing
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
