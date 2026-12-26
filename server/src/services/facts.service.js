import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { summarise, isInningsComplete } from './scoring.service.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const slug = (name) => name.toLowerCase().replace(/ /g, '-');
const symbol = (b) => (b.isWicket ? 'W' : b.extraType === 'WIDE' ? 'wide'
  : b.extraType === 'NO_BALL' ? `no-ball+${b.runs}` : String(b.runs));

const groupBy = (list, key) => list.reduce((map, item) => {
  if (!map.has(item[key])) map.set(item[key], []);
  return map.set(item[key], [...map.get(item[key]), item]);
}, new Map());

// Turns stored balls into ready-made true sentences. All numbers are computed here
export function buildFacts(match, balls) {
  const facts = [];
  const add = (id, text) => facts.push({ id, text });
  const teams = [match.teamA, match.teamB];
  const totals = [];

  for (const [innings, list] of groupBy(balls, 'innings')) {
    const team = teams[innings - 1];
    const s = summarise(list);
    totals[innings] = s;
    add(`score.${innings}`, `${team} (innings ${innings}): ${s.runs} for ${s.wickets} after ${s.overs} overs.`);
    add(`runrate.${innings}`, `${team}'s run rate is ${s.runRate.toFixed(2)} runs per over.`);
    add(`extras.${innings}`, `${team} have received ${plural(s.extras, 'extra run')}.`);

    const batters = [...groupBy(list, 'batsman')].map(([name, faced]) => ({
      name,
      runs: faced.reduce((sum, b) => sum + b.runs, 0),
      balls: faced.filter((b) => b.extraType !== 'WIDE').length,
      fours: faced.filter((b) => b.runs === 4).length,
      sixes: faced.filter((b) => b.runs === 6).length,
      out: list.some((b) => b.dismissedPlayer === name),
    }));
    for (const b of batters) {
      add(`bat.${slug(b.name)}`, `${b.name} scored ${plural(b.runs, 'run')} from ${plural(b.balls, 'ball')} `
        + `(${plural(b.fours, 'four')}, ${b.sixes} sixes), ${b.out ? 'and was dismissed' : 'not out'}.`);
    }
    const best = Math.max(...batters.map((b) => b.runs));
    const leaders = batters.filter((b) => b.runs === best).map((b) => b.name);
    add(`top.${innings}`, `Top scorer for ${team}: ${leaders.join(' and ')} with ${plural(best, 'run')}.`);

    const fallen = list.filter((b) => b.isWicket);
    add(`wickets.${innings}`, fallen.length
      ? `Wickets for ${team}: ${fallen.map((b) => `${b.dismissedPlayer} (over ${b.over}.${b.ballInOver}, bowled by ${b.bowler})`).join('; ')}.`
      : `${team} have not lost a wicket.`);
    add(`boundaries.${innings}`, `${team} have hit ${plural(list.filter((b) => b.runs === 4).length, 'four')} `
      + `and ${list.filter((b) => b.runs === 6).length} sixes.`);

    for (const [name, bowled] of groupBy(list, 'bowler')) {
      const figures = summarise(bowled);
      add(`bowl.${slug(name)}`, `${name} has taken ${plural(figures.wickets, 'wicket')} for `
        + `${plural(figures.runs, 'run')} in ${figures.overs} overs.`);
    }
  }

  const latest = balls.at(-1);
  if (latest) {
    add('recent', `The last deliveries, oldest first: ${balls.slice(-6).map(symbol).join(', ')}.`);
  }
  if (totals[1] && totals[2]) {
    const need = totals[1].runs + 1 - totals[2].runs;
    if (isInningsComplete(totals[2], match.oversPerInnings, totals[1].runs + 1)) {
      const margin = totals[1].runs - totals[2].runs;
      add('result', need <= 0 ? `${teams[1]} won by ${plural(10 - totals[2].wickets, 'wicket')}.`
        : margin === 0 ? 'The match was tied.' : `${teams[0]} won by ${plural(margin, 'run')}.`);
    } else {
      add('chase', `${teams[1]} need ${plural(need, 'run')} from `
        + `${plural(match.oversPerInnings * 6 - totals[2].legalBalls, 'ball')} to win.`);
    }
  }
  return facts;
}

export async function matchFacts(matchId) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) throw new HttpError(404, 'Match not found');
  const balls = await prisma.ball.findMany({
    where: { matchId, cycle: match.cycle },
    orderBy: { seq: 'asc' },
  });
  return buildFacts(match, balls);
}
