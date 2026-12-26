import pg from 'pg';
import { env } from '../config/env.js';

// How server instances tell each other that match X changed.
// Uses PostgreSQL LISTEN/NOTIFY. To use Redis Pub/Sub instead, replace
// only this file.
const BALL = 'ball_created';
const LEADERBOARD = 'leaderboard_changed';
const CHAT = 'chat_message';
const COMMENTARY = 'commentary_added';

// Called inside a transaction: PostgreSQL delivers it only on commit
const publish = (tx, channel, payload) =>
  tx.$executeRaw`SELECT pg_notify(${channel}, ${payload})`;

export const publishBall = (tx, matchId) => publish(tx, BALL, matchId);
export const publishLeaderboard = (tx, matchId) => publish(tx, LEADERBOARD, matchId);
export const publishChat = (tx, messageId) => publish(tx, CHAT, messageId);
export const publishCommentary = (tx, ballId) => publish(tx, COMMENTARY, ballId);

export function createSubscriber({ onBall, onLeaderboard, onChat, onCommentary, onReconnect, name = 'krikbuzz-listener' }) {
  let client = null;
  let timer = null;
  let stopped = false;
  let connectedBefore = false;

  function retry(failed) {
    if (stopped || client !== failed) return; // already handled
    client = null;
    failed.end().catch(() => {});
    timer = setTimeout(connect, 1000);
  }

  async function connect() {
    const next = new pg.Client({
      connectionString: env.DATABASE_URL,
      application_name: name,
    });
    client = next;
    next.on('error', () => retry(next));
    next.on('end', () => retry(next));
    const handlers = { [BALL]: onBall, [LEADERBOARD]: onLeaderboard, [CHAT]: onChat, [COMMENTARY]: onCommentary };
    next.on('notification', ({ channel, payload }) => handlers[channel]?.(payload));
    try {
      await next.connect();
      await next.query(`LISTEN ${BALL}; LISTEN ${LEADERBOARD}; LISTEN ${CHAT}; LISTEN ${COMMENTARY}`);
      // Notifications sent while we were away are lost, so catch up
      if (connectedBefore) onReconnect();
      connectedBefore = true;
    } catch (error) {
      console.error('Ball listener error:', error.message);
      retry(next);
    }
  }

  return {
    start: connect, // resolves once listening
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await client?.end().catch(() => {});
    },
  };
}
