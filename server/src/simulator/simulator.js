import pg from 'pg';
import { env } from '../config/env.js';
import { generateBall, pruneBalls } from '../services/ball.service.js';

// Only the process holding a PostgreSQL advisory lock generates balls.
// The lock belongs to one connection, so it needs its own client (not Prisma's
// pool). If the process dies, PostgreSQL frees it and another takes over.
export function createSimulator({ matchId, intervalMs, lockKey = `simulator:${matchId}` }) {
  let lock = null; // the connection holding the lock
  let timer = null;
  let running = false;
  let inFlight = Promise.resolve();

  async function release() {
    const client = lock;
    lock = null;
    await client?.end().catch(() => {});
  }

  async function acquire() {
    const client = new pg.Client({ connectionString: env.DATABASE_URL });
    client.on('error', () => {
      if (lock === client) lock = null;
    });
    try {
      await client.connect();
      const { rows } = await client.query(
        'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
        [lockKey],
      );
      if (rows[0].locked) {
        lock = client;
        console.log(`Simulator running for "${matchId}"`);
        return;
      }
    } catch (error) {
      await client.end().catch(() => {});
      throw error;
    }
    await client.end(); // another process is the simulator
  }

  async function tick() {
    const started = Date.now();
    try {
      if (lock) await lock.query('SELECT 1'); // are we still connected?
      else await acquire();
      if (lock && running) {
        const { seq } = await generateBall(matchId);
        if (seq % 100 === 0) await pruneBalls(matchId, env.DEMO_KEEP_BALLS);
      }
    } catch (error) {
      // Database down or restarting: drop the lock and try again next tick
      console.error('Simulator error:', error.message);
      await release();
    }
    if (running) {
      // The next tick starts only after this one ends, so ticks never overlap
      timer = setTimeout(run, Math.max(0, intervalMs - (Date.now() - started)));
    }
  }

  function run() {
    inFlight = tick();
  }

  return {
    start() {
      if (running) return;
      running = true;
      run();
    },
    async stop() {
      running = false;
      clearTimeout(timer);
      await inFlight;
      await release();
    },
    isLeader: () => lock !== null,
  };
}
