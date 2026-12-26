import { WebSocketServer } from 'ws';
import { createHub } from './hub.js';
import { createSubscriber } from './pubsub.js';
import { sinceSchema } from '../validation/match.schemas.js';

const HEARTBEAT_MS = 30_000;

// Serves /ws?matchId=<id>&since=<seq> on the same port as the API
export function attachWebSockets(httpServer, { listenerName } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const hub = createHub();
  const subscriber = createSubscriber({
    name: listenerName,
    onBall: hub.broadcast,
    onLeaderboard: hub.broadcastLeaderboard,
    onChat: hub.broadcastChat,
    onCommentary: hub.broadcastCommentary,
    onReconnect: hub.broadcastAll,
  });

  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname !== '/ws') return socket.destroy();
    wss.handleUpgrade(request, socket, head, (ws) => onConnection(ws, url.searchParams));
  });

  function onConnection(socket, query) {
    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('error', () => socket.terminate());

    const matchId = query.get('matchId');
    const since = sinceSchema.safeParse(query.get('since') ?? undefined);
    if (!matchId || !since.success) return socket.close(1008, 'Invalid matchId or since');

    hub.join(socket, matchId, since.data).catch((error) => {
      console.error('Join failed:', error.message);
      socket.close(1011, 'Try again');
    });
  }

  // Removes connections that died without saying goodbye
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  const ready = subscriber.start();

  return {
    ready,
    async close() {
      clearInterval(heartbeat);
      for (const socket of wss.clients) socket.terminate();
      await subscriber.stop();
    },
  };
}
