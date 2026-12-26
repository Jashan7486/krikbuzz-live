import { useState } from 'react';
import { apiPost } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Button, Card, Empty } from '../components/ui.jsx';

export default function Admin() {
  const { token, user, guard } = useAuth();
  const { matchId, match, status } = useMatch();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  // Hiding the page is only convenience: the server also checks the role
  if (user?.role !== 'admin') return <Empty>This page is for administrators.</Empty>;

  async function simulate(count) {
    setPending(true);
    try {
      await guard(apiPost(`/api/matches/${matchId}/simulate`, { count }, token));
      toast(`Added ${count} ball${count === 1 ? '' : 's'}`);
    } catch (e) {
      toast(e.message, 'error');
    }
    setPending(false);
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="font-score text-4xl font-bold">Admin</h1>
      <Card title="Match">
        <dl className="grid grid-cols-2 gap-y-2">
          <dt className="text-muted">Teams</dt><dd>{match ? `${match.teamA} v ${match.teamB}` : '…'}</dd>
          <dt className="text-muted">Status</dt><dd>{match?.status ?? '…'}</dd>
          <dt className="text-muted">Replay number</dt><dd>{match?.cycle ?? '…'}</dd>
          <dt className="text-muted">Last ball sequence</dt><dd>{match?.lastSeq ?? '…'}</dd>
          <dt className="text-muted">Your connection</dt><dd>{status}</dd>
        </dl>
      </Card>
      <Card title="Add balls now">
        <p className="mb-3 text-muted">The simulator keeps running. These are extra deliveries.</p>
        <div className="flex gap-2">
          <Button disabled={pending} onClick={() => simulate(1)}>Bowl 1 ball</Button>
          <Button variant="quiet" disabled={pending} onClick={() => simulate(6)}>Bowl 6 balls</Button>
        </div>
      </Card>
    </div>
  );
}
