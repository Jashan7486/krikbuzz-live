import { useState } from 'react';
import { apiPost } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import { Button, Card, SignInPrompt, inputStyle } from '../components/ui.jsx';

const SUGGESTIONS = ['Who is the top scorer?', 'What is the current score?', 'What is the run rate?', 'Which wickets have fallen?'];

export default function Ask() {
  const { token, guard } = useAuth();
  const { matchId } = useMatch();
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function ask(value) {
    setPending(true);
    setError(null);
    try {
      const { answer } = await guard(apiPost(`/api/matches/${matchId}/ask`, { question: value }, token));
      setHistory((h) => [{ id: Date.now(), question: value, answer }, ...h]);
      setQuestion('');
    } catch (e) {
      setError(e.message);
    }
    setPending(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="font-score text-4xl font-bold">Ask the match</h1>
        <p className="text-muted">Answers use only the recorded balls of this match.</p>
      </div>
      {!token ? <SignInPrompt action="ask a question" /> : (
        <>
          <ul className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => <li key={s}><Button variant="quiet" disabled={pending} onClick={() => ask(s)}>{s}</Button></li>)}
          </ul>
          <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2">
            <label className="flex-1">
              <span className="sr-only">Your question</span>
              <input className={inputStyle} value={question} minLength={3} maxLength={300} required onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about this match" />
            </label>
            <Button type="submit" disabled={pending}>{pending ? 'Checking…' : 'Ask'}</Button>
          </form>
          {error && <p role="alert" className="text-out">{error}</p>}
          <div aria-live="polite" className="space-y-3">
            {history.map((item) => (
              <Card key={item.id}>
                <p className="text-muted">{item.question}</p>
                <p className="mt-1">{item.answer}</p>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
