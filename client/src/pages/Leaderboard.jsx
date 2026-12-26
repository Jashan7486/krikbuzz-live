import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import { Card, Empty, Loading } from '../components/ui.jsx';

export default function Leaderboard() {
  const { user } = useAuth();
  const { leaderboard, loadSocial } = useMatch();
  useEffect(loadSocial, [loadSocial]); // include predictions not yet scored

  return (
    <Card title="Leaderboard">
      {leaderboard === null ? <Loading label="Loading leaderboard" />
        : leaderboard.length === 0 ? <Empty>No predictions yet. Make the first one.</Empty> : (
          <ol className="divide-y divide-line">
            {leaderboard.map((row) => (
              <li key={row.userId} className={`flex items-center gap-3 py-3 ${row.userId === user?.id ? 'text-live' : ''}`}>
                <span className="w-8 font-score text-2xl font-bold">{row.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{row.name}{row.userId === user?.id && ' (you)'}</span>
                  <span className="text-sm text-muted">{row.exact} exact from {row.predictions}</span>
                </span>
                <span className="font-score text-2xl font-bold">{row.points} pts</span>
              </li>
            ))}
          </ol>
        )}
    </Card>
  );
}
