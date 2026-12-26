import { useMatch } from '../context/MatchContext.jsx';
import { overNumber } from '../utils/ball.js';
import BallToken from './BallToken.jsx';
import { Empty } from './ui.jsx';

export default function CommentaryList({ limit }) {
  const { balls } = useMatch();
  if (!balls.length) return <Empty>No balls yet. Updates appear here as they are bowled.</Empty>;

  return (
    <ol className="divide-y divide-line">
      {balls.slice(0, limit).map((ball) => (
        <li key={ball.seq} className="flex gap-3 py-3">
          <BallToken ball={ball} />
          <div className="min-w-0">
            <p>{ball.commentary?.text ?? `${ball.bowler} to ${ball.batsman}.`}</p>
            <p className="text-sm text-muted">
              Over {overNumber(ball)}, innings {ball.innings}
              {ball.commentary?.source === 'ai' && ', written by AI'}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
