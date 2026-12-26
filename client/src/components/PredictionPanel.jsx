import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Button, Card, ErrorState, Loading, SignInPrompt, inputStyle } from './ui.jsx';

const BUCKETS = ['0-5', '6-10', '11+'];

export default function PredictionPanel({ showHistory = false }) {
  const { token, guard } = useAuth();
  const { matchId, match, balls, leaderboard } = useMatch();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [over, setOver] = useState(null);
  const [bucket, setBucket] = useState('6-10');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    if (!token) return;
    guard(apiGet(`/api/matches/${matchId}/predictions/me`, token))
      .then((d) => { setData(d); setError(null); })
      .catch((e) => setError(e.message));
  }, [token, matchId, guard]);

  // Reload when a new over starts, or when scores are announced
  const overKey = balls[0] ? `${balls[0].cycle}-${balls[0].innings}-${balls[0].over}` : '';
  useEffect(load, [load, overKey, leaderboard]);

  if (!token) return <SignInPrompt action="predict the next over" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data || !match) return <Loading label="Loading predictions" />;

  const { innings, over: next } = data.nextOver;
  const options = [0, 1, 2, 3].map((i) => next + i).filter((o) => o <= match.oversPerInnings);
  const chosen = options.includes(over) ? over : next;
  const existing = data.predictions.find(
    (p) => p.cycle === match.cycle && p.innings === innings && p.over === chosen,
  );

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await guard(apiPost(`/api/matches/${matchId}/predictions`, { innings, over: chosen, bucket }, token));
      toast(`Prediction saved for over ${chosen}`);
    } catch (e) {
      toast(e.message, 'error');
    }
    setSaving(false);
    load();
  }

  return (
    <div className="space-y-4">
      <Card title="Predict an over">
        <form onSubmit={submit} className="space-y-3">
          <label className="block">
            <span className="mb-1 block font-medium">Over (innings {innings})</span>
            <select className={inputStyle} value={chosen} onChange={(e) => setOver(Number(e.target.value))}>
              {options.map((o) => <option key={o} value={o}>Over {o}</option>)}
            </select>
          </label>
          <fieldset disabled={Boolean(existing)}>
            <legend className="mb-1 font-medium">Runs in that over</legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => (
                <label key={b} className="cursor-pointer">
                  <input
                    type="radio" name="bucket" value={b} className="peer sr-only"
                    checked={(existing?.bucket ?? bucket) === b} onChange={() => setBucket(b)}
                  />
                  <span className="grid min-h-14 place-items-center rounded-xl border border-line font-score text-2xl font-bold peer-checked:border-live peer-checked:bg-live peer-checked:text-pitch peer-focus-visible:outline-2 peer-focus-visible:outline-live peer-disabled:opacity-60">
                    {b}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" className="w-full" disabled={saving || Boolean(existing)}>
            {existing ? 'Prediction saved' : saving ? 'Saving…' : 'Save prediction'}
          </Button>
          <p className="text-sm text-muted">Exact range 10 points, next range 3. Locks when the over starts.</p>
        </form>
      </Card>

      {showHistory && (
        <Card title="Your predictions">
          {data.predictions.length === 0 && <p className="text-muted">None yet.</p>}
          <ul className="divide-y divide-line">
            {data.predictions.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>Match {p.cycle}, innings {p.innings}, over {p.over}: {p.bucket}</span>
                <strong className={p.points ? 'text-live' : 'text-muted'}>
                  {p.points === null ? 'Not scored' : `${p.points} pts`}
                </strong>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
