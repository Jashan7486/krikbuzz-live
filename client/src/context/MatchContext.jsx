import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { apiGet } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';

const MATCH_ID = 'demo';
const MatchContext = createContext(null);
export const useMatch = () => useContext(MatchContext);

// One socket for the whole app, shared by every screen
export function MatchProvider({ children }) {
  const [match, setMatch] = useState(null);
  const [error, setError] = useState(null);
  const [chat, setChat] = useState(null); // null = loading
  const [leaderboard, setLeaderboard] = useState(null);
  const busy = useRef(false);
  const again = useRef(false);

  // The server calculates the score; we refetch it when a ball arrives.
  // Only one request runs at a time
  const refresh = useCallback(async () => {
    if (busy.current) { again.current = true; return; }
    busy.current = true;
    do {
      again.current = false;
      try {
        const data = await apiGet(`/api/matches/${MATCH_ID}`);
        setMatch(data.match);
        setError(null);
      } catch (e) {
        setError(e.message);
      }
    } while (again.current);
    busy.current = false;
  }, []);

  const addChat = (incoming) => setChat((list) => {
    const byId = new Map([...(list ?? []), ...incoming].map((m) => [m.id, m]));
    return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-100);
  });

  const loadSocial = useCallback(() => {
    apiGet(`/api/matches/${MATCH_ID}/chat`).then((d) => addChat(d.messages)).catch(() => {});
    apiGet(`/api/matches/${MATCH_ID}/leaderboard`).then((d) => setLeaderboard(d.leaderboard)).catch(() => {});
  }, []);

  const { balls, status } = useMatchSocket(MATCH_ID, (event) => {
    if (event.type === 'chat') addChat([event.message]);
    if (event.type === 'leaderboard') setLeaderboard(event.leaderboard);
    if (event.type === 'connected') { refresh(); loadSocial(); }
  });

  const newest = balls[0]?.seq;
  useEffect(() => { refresh(); }, [newest, refresh]);

  return (
    <MatchContext.Provider
      value={{ matchId: MATCH_ID, match, error, balls, status, chat, addChat, leaderboard, loadSocial, refresh }}
    >
      {children}
    </MatchContext.Provider>
  );
}
