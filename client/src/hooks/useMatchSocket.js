import { useEffect, useRef, useState } from 'react';
import { API_URL, apiGet } from '../api/client.js';

const WS_URL = API_URL.replace(/^http/, 'ws'); // https becomes wss
const STALE_MS = 10_000; // the demo bowls every few seconds
const KEEP = 60;

// Newest first, one entry per seq. Commentary is never overwritten with nothing
const merge = (list, incoming) => {
  const bySeq = new Map(list.map((b) => [b.seq, b]));
  for (const ball of incoming) {
    bySeq.set(ball.seq, {
      ...bySeq.get(ball.seq),
      ...ball,
      commentary: ball.commentary ?? bySeq.get(ball.seq)?.commentary,
    });
  }
  return [...bySeq.values()].sort((a, b) => b.seq - a.seq).slice(0, KEEP);
};

export function useMatchSocket(matchId, onEvent) {
  const [balls, setBalls] = useState([]);
  const [status, setStatus] = useState('connecting');
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    let socket = null;
    let lastSeq = null; // survives reconnects
    let attempts = 0;
    let retryTimer = null;
    let staleTimer = null;
    let stopped = false;

    function drop() {
      clearTimeout(staleTimer);
      if (!socket) return;
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      socket = null;
    }

    function reconnect() {
      drop();
      clearTimeout(retryTimer);
      if (stopped) return;
      setStatus('reconnecting');
      const delay = Math.min(500 * 2 ** attempts, 5000);
      attempts += 1;
      retryTimer = setTimeout(connect, delay);
    }

    // A lost network may never close the socket, so watch for silence
    function watch() {
      clearTimeout(staleTimer);
      staleTimer = setTimeout(reconnect, STALE_MS);
    }

    // Recent balls with their commentary lines
    async function history() {
      const { match } = await apiGet(`/api/matches/${matchId}`);
      const since = Math.max(0, match.lastSeq - KEEP);
      const data = await apiGet(`/api/matches/${matchId}/balls?since=${since}`);
      if (!stopped) setBalls((list) => merge(list, data.balls));
      return data.balls.at(-1)?.seq ?? match.lastSeq;
    }

    async function connect() {
      try {
        if (lastSeq === null) lastSeq = await history();
      } catch {
        return reconnect();
      }
      if (stopped) return;
      socket = new WebSocket(`${WS_URL}/ws?matchId=${matchId}&since=${lastSeq}`);
      watch();
      socket.onopen = () => {
        if (attempts > 0) history().catch(() => {}); // lines missed while away
        attempts = 0;
        setStatus('live');
        handler.current({ type: 'connected' });
      };
      socket.onmessage = (event) => {
        watch();
        const message = JSON.parse(event.data);
        if (message.type === 'ball') {
          if (message.seq <= lastSeq) return; // duplicate
          lastSeq = message.seq;
          setBalls((list) => merge(list, [message]));
        } else if (message.type === 'commentary') {
          const { seq, text, source } = message;
          setBalls((list) => list.map((b) => (b.seq === seq ? { ...b, commentary: { text, source } } : b)));
        } else {
          handler.current(message);
        }
      };
      socket.onclose = reconnect;
    }

    window.addEventListener('offline', reconnect);
    connect();

    return () => {
      stopped = true;
      window.removeEventListener('offline', reconnect);
      clearTimeout(retryTimer);
      drop();
    };
  }, [matchId]);

  return { balls, status };
}
