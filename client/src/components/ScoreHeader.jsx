import { useMatch } from '../context/MatchContext.jsx';
import BallToken from './BallToken.jsx';

export function ConnectionBadge() {
  const { status } = useMatch();
  const live = status === 'live';
  return (
    <span role="status" className={`inline-flex items-center gap-2 font-semibold ${live ? 'text-live' : 'text-six'}`}>
      <span aria-hidden="true" className={`size-2.5 rounded-full bg-current ${live ? 'motion-safe:animate-pulse' : ''}`} />
      {live ? 'LIVE' : status === 'connecting' ? 'Connecting' : 'Reconnecting'}
    </span>
  );
}

// The broadcast scoreboard: batting side, big score, and this over
export default function ScoreHeader() {
  const { match, balls } = useMatch();
  const current = match.innings.at(-1);
  const first = current?.innings === 2 ? match.innings[0] : null;
  const thisOver = current
    ? balls.filter((b) => b.cycle === match.cycle && b.innings === current.innings
        && b.over === match.recentBalls.at(-1)?.over).reverse()
    : [];
  const need = first ? match.target - current.runs : null;

  return (
    <section aria-label="Score" className="rounded-2xl bg-linear-to-br from-[#1b2a52] to-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted">{match.teamA} v {match.teamB}</p>
        <ConnectionBadge />
      </div>

      {current ? (
        <>
          <h1 className="mt-3 text-xl font-semibold">{current.team}</h1>
          <p className="font-score font-bold leading-none">
            <span className="text-8xl tabular-nums">{current.runs}/{current.wickets}</span>
            <span className="block text-2xl text-muted sm:ml-3 sm:inline sm:text-3xl">{current.overs} of {match.oversPerInnings} overs</span>
          </p>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
            <div className="flex gap-2"><dt className="text-muted">Run rate</dt><dd className="font-semibold">{current.runRate.toFixed(2)}</dd></div>
            {first && <div className="flex gap-2"><dt className="text-muted">{first.team}</dt><dd className="font-semibold">{first.runs}/{first.wickets}</dd></div>}
          </dl>
          {first && (
            <p className="mt-2 font-semibold text-six">
              {need <= 0 ? `${current.team} won` : match.crease ? `Needs ${need} to win` : `${first.team} won`}
            </p>
          )}
        </>
      ) : <p className="mt-4 text-2xl font-semibold">Waiting for the first ball</p>}

      {thisOver.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <h2 className="mb-2 text-muted">This over</h2>
          <ol className="flex gap-2 overflow-x-auto pb-1">
            {thisOver.map((ball) => <li key={ball.seq}><BallToken ball={ball} animate /></li>)}
          </ol>
        </div>
      )}
    </section>
  );
}
