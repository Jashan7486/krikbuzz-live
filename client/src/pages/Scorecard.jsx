import { useMatch } from '../context/MatchContext.jsx';
import { Card, Empty, ErrorState, Loading } from '../components/ui.jsx';

function Table({ caption, columns, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-sm text-muted">
          <tr>{columns.map((c, i) => <th key={c} scope="col" className={`py-1 font-medium ${i ? 'pl-3 text-right' : ''}`}>{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(([name, note, ...values]) => (
            <tr key={name}>
              <th scope="row" className="py-2 font-semibold">{name}{note && <span className="block text-sm font-normal text-muted">{note}</span>}</th>
              {values.map((v, i) => <td key={columns[i + 1]} className="pl-3 text-right tabular-nums">{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Scorecard() {
  const { match, error, refresh } = useMatch();
  if (!match) return error ? <ErrorState message={error} onRetry={refresh} /> : <Loading label="Loading scorecard" />;
  if (!match.innings.length) return <Empty>The scorecard appears after the first ball.</Empty>;

  return (
    <div className="space-y-4">
      <h1 className="font-score text-4xl font-bold">Scorecard</h1>
      {match.innings.map((innings) => (
        <Card key={innings.innings} title={innings.team} action={<span className="font-score text-2xl font-bold">{innings.runs}/{innings.wickets} <span className="text-lg text-muted">({innings.overs})</span></span>}>
          <Table
            caption={`${innings.team} batting`}
            columns={['Batter', 'R', 'B', '4s', '6s']}
            rows={innings.batting.map((b) => [b.name, b.dismissedBy ? `out, bowler ${b.dismissedBy}` : 'not out', b.runs, b.balls, b.fours, b.sixes])}
          />
          <p className="my-3 text-muted">Extras {innings.extras}, run rate {innings.runRate.toFixed(2)}</p>
          <Table
            caption={`Bowling against ${innings.team}`}
            columns={['Bowler', 'O', 'R', 'W']}
            rows={innings.bowling.map((b) => [b.name, null, b.overs, b.runs, b.wickets])}
          />
        </Card>
      ))}
    </div>
  );
}
