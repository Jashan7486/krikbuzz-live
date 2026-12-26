import { useEffect, useRef, useState } from 'react';
import { apiPost } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import { Button, Card, Empty, Loading, SignInPrompt, inputStyle } from '../components/ui.jsx';

export default function Chat() {
  const { token, user, guard } = useAuth();
  const { matchId, chat, addChat } = useMatch();
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const list = useRef(null);

  // Keep the newest message in view
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [chat]);

  async function send(event) {
    event.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const data = await guard(apiPost(`/api/matches/${matchId}/chat`, { text }, token));
      addChat([data.message]);
      setText('');
    } catch (e) {
      setError(e.message); // the text stays, so it can be edited and resent
    }
    setSending(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <h1 className="font-score text-4xl font-bold">Fan chat</h1>
      <Card>
        <div ref={list} className="h-[50vh] overflow-y-auto" tabIndex={0} role="log" aria-label="Chat messages">
          {chat === null ? <Loading label="Loading chat" /> : chat.length === 0 ? <Empty>No messages yet. Say something about the match.</Empty> : (
            <ul className="space-y-3">
              {chat.map((m) => (
                <li key={m.id}>
                  <p className={`text-sm font-semibold ${m.userId === user?.id ? 'text-live' : 'text-muted'}`}>{m.name}</p>
                  <p className="break-words">{m.text}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
      {token ? (
        <form onSubmit={send}>
          <div className="flex gap-2">
            <label className="flex-1">
              <span className="sr-only">Message</span>
              <input className={inputStyle} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Write a message" />
            </label>
            <Button type="submit" disabled={sending || !text.trim()}>{sending ? 'Checking…' : 'Send'}</Button>
          </div>
          {error && <p role="alert" className="mt-2 text-out">{error}</p>}
        </form>
      ) : <SignInPrompt action="join the chat" />}
    </div>
  );
}
