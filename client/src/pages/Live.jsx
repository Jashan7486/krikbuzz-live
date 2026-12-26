import { useMatch } from '../context/MatchContext.jsx';
import ScoreHeader from '../components/ScoreHeader.jsx';
import CommentaryList from '../components/CommentaryList.jsx';
import PredictionPanel from '../components/PredictionPanel.jsx';
import { Card, ErrorState, Loading } from '../components/ui.jsx';

export default function Live() {
  const { match, error, refresh } = useMatch();
  if (!match) return error ? <ErrorState message={error} onRetry={refresh} /> : <Loading label="Loading match" />;

  const current = match.innings.at(-1);
  const batters = match.crease ? [match.crease.striker, match.crease.nonStriker] : [];
  const bowler = current?.bowling.find((b) => b.name === match.crease?.bowler);

  return (
    <div className="grid items-start gap-4 md:grid-cols-[3fr_2fr]">
      <div className="space-y-4">
        <ScoreHeader />
        <Card title="At the crease">
          {match.crease ? (
            <table className="w-full text-left">
              <thead className="text-sm text-muted">
                <tr><th scope="col" className="font-medium">Player</th><th scope="col" className="text-right font-medium">Score</th></tr>
              </thead>
              <tbody>
                {batters.map((name, i) => {
                  const stat = current.batting.find((b) => b.name === name);
                  return (
                    <tr key={name}>
                      <th scope="row" className="py-1 font-semibold">{name}{i === 0 && <span className="ml-2 text-sm text-live">on strike</span>}</th>
                      <td className="text-right font-score text-xl">{stat?.runs ?? 0} ({stat?.balls ?? 0})</td>
                    </tr>
                  );
                })}
                <tr className="border-t border-line">
                  <th scope="row" className="pt-2 font-semibold">{match.crease.bowler}<span className="ml-2 text-sm text-muted">bowling</span></th>
                  <td className="pt-2 text-right font-score text-xl">{bowler ? `${bowler.wickets}/${bowler.runs} in ${bowler.overs}` : '0/0'}</td>
                </tr>
              </tbody>
            </table>
          ) : <p className="text-muted">Between innings. Play resumes in a moment.</p>}
        </Card>
        <Card title="Commentary" action={<a href="#/commentary" className="font-semibold text-live">All balls</a>}>
          <CommentaryList limit={5} />
        </Card>
      </div>
      <PredictionPanel />
    </div>
  );
}
