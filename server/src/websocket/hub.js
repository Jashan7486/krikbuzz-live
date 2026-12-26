import { prisma } from '../db/prisma.js';
import { toPublicBall } from '../services/ball.service.js';
import { leaderboard } from '../services/leaderboard.service.js';
import { findMessage, toPublicMessage } from '../services/chat.service.js';

const BATCH = 500;
const MAX_BUFFERED = 1_000_000; // bytes waiting on a slow client

const ballsAfter = (matchId, seq) =>
  prisma.ball.findMany({
    where: { matchId, seq: { gt: seq } },
    orderBy: { seq: 'asc' },
    take: BATCH,
  });

const encode = (ball) => JSON.stringify({ type: 'ball', ...toPublicBall(ball) });
const isOpen = (socket) => socket.readyState === socket.OPEN;

export function createHub() {
  // matchId -> { clients: socket -> last seq sent, waiting, cursor, queue }
  const rooms = new Map();

  function roomFor(matchId) {
    if (!rooms.has(matchId)) {
      rooms.set(matchId, {
        clients: new Map(), waiting: [], cursor: 0, queue: Promise.resolve(),
      });
    }
    return rooms.get(matchId);
  }

  // Runs tasks for one match strictly one after another
  function enqueue(room, task) {
    const result = room.queue.then(task);
    room.queue = result.catch(() => {});
    return result;
  }

  // Sends everything after `from`; returns the last seq sent
  async function replay(socket, matchId, from) {
    let last = from;
    let balls;
    do {
      balls = await ballsAfter(matchId, last);
      if (!isOpen(socket) || balls.length === 0) break;
      // Wait for each batch to drain, so long replays do not fill memory
      await new Promise((resolve) => {
        balls.forEach((ball, i) =>
          socket.send(encode(ball), i === balls.length - 1 ? resolve : undefined));
      });
      last = balls.at(-1).seq;
    } while (balls.length === BATCH);
    return last;
  }

  async function join(socket, matchId, since) {
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) return socket.close(1008, 'Match not found');
    const room = roomFor(matchId);
    socket.on('close', () => room.clients.delete(socket));

    // 1. Bulk replay outside the queue, so live fans are not held up
    const from = Math.min(since, match.lastSeq);
    const last = from < match.lastSeq ? await replay(socket, matchId, from) : from;

    // 2. Wait to be subscribed. Everyone waiting is handled by one queued task,
    //    so many fans joining at once do not delay live balls one by one
    room.waiting.push({ socket, last });
    if (room.waiting.length === 1) {
      enqueue(room, () => subscribeWaiting(room, matchId)).catch((error) => {
        console.error('Subscribe failed:', error.message);
      });
    }
  }

  // Runs inside the queue: a final catch-up, then subscribe. No broadcast can
  // run in between, so no ball can fall between replay and live delivery
  async function subscribeWaiting(room, matchId) {
    const joiners = room.waiting.splice(0);
    try {
      let after = Math.min(...joiners.map((j) => j.last));
      let balls;
      do {
        balls = await ballsAfter(matchId, after);
        for (const ball of balls) {
          const message = encode(ball);
          for (const joiner of joiners) {
            if (ball.seq <= joiner.last || !isOpen(joiner.socket)) continue;
            joiner.socket.send(message);
            joiner.last = ball.seq;
          }
          after = ball.seq;
        }
      } while (balls.length === BATCH);
    } catch (error) {
      joiners.forEach(({ socket }) => socket.close(1011, 'Try again'));
      throw error;
    }
    const open = joiners.filter((j) => isOpen(j.socket));
    if (open.length && room.clients.size === 0) {
      room.cursor = Math.min(...open.map((j) => j.last));
    }
    open.forEach((j) => room.clients.set(j.socket, j.last));
  }

  // Reads from the database instead of trusting the notification, so balls
  // always go out in seq order with no gaps
  function broadcast(matchId) {
    const room = rooms.get(matchId);
    if (!room) return Promise.resolve();
    return enqueue(room, async () => {
      let balls;
      do {
        if (room.clients.size === 0) return;
        balls = await ballsAfter(matchId, room.cursor);
        for (const ball of balls) {
          const message = encode(ball);
          for (const [socket, last] of room.clients) {
            if (ball.seq <= last) continue; // already had it from replay
            if (!isOpen(socket) || socket.bufferedAmount > MAX_BUFFERED) {
              // Too slow or gone: drop it. It reconnects with `since`
              socket.terminate();
              room.clients.delete(socket);
              continue;
            }
            socket.send(message);
            room.clients.set(socket, ball.seq);
          }
          room.cursor = ball.seq;
        }
      } while (balls.length === BATCH);
    }).catch((error) => console.error('Broadcast failed:', error.message));
    // cursor did not move on failure, so the next notification retries
  }

  function broadcastLeaderboard(matchId) {
    const room = rooms.get(matchId);
    if (!room) return Promise.resolve();
    return enqueue(room, async () => {
      if (room.clients.size === 0) return;
      const rows = await leaderboard(matchId);
      if (rows.length === 0) return; // nobody has predicted yet
      const message = JSON.stringify({ type: 'leaderboard', leaderboard: rows });
      for (const socket of room.clients.keys()) {
        if (isOpen(socket)) socket.send(message);
      }
    }).catch((error) => console.error('Leaderboard broadcast failed:', error.message));
  }

  async function broadcastChat(messageId) {
    try {
      const found = await findMessage(messageId);
      const room = found && rooms.get(found.matchId);
      if (!room) return;
      const message = JSON.stringify({ type: 'chat', message: toPublicMessage(found) });
      for (const socket of room.clients.keys()) {
        if (isOpen(socket)) socket.send(message);
      }
    } catch (error) {
      console.error('Chat broadcast failed:', error.message);
    }
  }

  async function broadcastCommentary(ballId) {
    try {
      const ball = await prisma.ball.findUnique({
        where: { id: ballId },
        include: { commentary: true },
      });
      const room = ball?.commentary && rooms.get(ball.matchId);
      if (!room) return;
      const { text, source } = ball.commentary;
      const message = JSON.stringify({ type: 'commentary', seq: ball.seq, text, source });
      // Queued behind the ball itself, so a line never arrives before its ball
      await enqueue(room, () => {
        for (const socket of room.clients.keys()) {
          if (isOpen(socket)) socket.send(message);
        }
      });
    } catch (error) {
      console.error('Commentary broadcast failed:', error.message);
    }
  }

  // After the listener reconnects, resend anything that may have been missed
  const broadcastAll = () =>
    Promise.all([...rooms.keys()].flatMap((id) => [broadcast(id), broadcastLeaderboard(id)]));

  return { join, broadcast, broadcastLeaderboard, broadcastChat, broadcastCommentary, broadcastAll };
}