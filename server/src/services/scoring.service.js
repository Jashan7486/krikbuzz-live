// Pure functions: the score is always calculated from the stored balls
const BALLS_PER_OVER = 6;
const MAX_WICKETS = 10;

export const formatOvers = (legalBalls) =>
  `${Math.floor(legalBalls / BALLS_PER_OVER)}.${legalBalls % BALLS_PER_OVER}`;

export function summarise(balls) {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = 0;

  for (const ball of balls) {
    runs += ball.runs + ball.extras;
    extras += ball.extras;
    if (ball.isWicket) wickets += 1;
    if (ball.isLegal) legalBalls += 1; // wides and no-balls do not count
  }

  const runRate = legalBalls ? Number(((runs * BALLS_PER_OVER) / legalBalls).toFixed(2)) : 0;
  return { runs, wickets, extras, legalBalls, overs: formatOvers(legalBalls), runRate };
}

export function isInningsComplete(summary, oversPerInnings, target = null) {
  return (
    summary.wickets >= MAX_WICKETS ||
    summary.legalBalls >= oversPerInnings * BALLS_PER_OVER ||
    (target !== null && summary.runs >= target) // the chase is won
  );
}

// Replays an innings to find who is on strike for the next ball
export function battingState(balls, lineup) {
  let striker = lineup[0];
  let nonStriker = lineup[1];
  let next = 2;
  let legalBalls = 0;

  for (const ball of balls) {
    if (ball.isWicket) {
      const incoming = lineup[next++];
      if (ball.dismissedPlayer === nonStriker) nonStriker = incoming;
      else striker = incoming;
    } else if (ball.runs % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }
    if (ball.isLegal) {
      legalBalls += 1;
      // Batters change ends after every over
      if (legalBalls % BALLS_PER_OVER === 0) [striker, nonStriker] = [nonStriker, striker];
    }
  }
  return { striker, nonStriker };
}

// Batting and bowling lines for one innings, in order of appearance
export function playerStats(balls) {
  const batting = new Map();
  const bowling = new Map();
  for (const ball of balls) {
    for (const name of [ball.batsman, ball.nonStriker]) {
      if (!batting.has(name)) {
        batting.set(name, { name, runs: 0, balls: 0, fours: 0, sixes: 0, dismissedBy: null });
      }
    }
    const batter = batting.get(ball.batsman);
    batter.runs += ball.runs;
    if (ball.extraType !== 'WIDE') batter.balls += 1; // a wide is not faced
    if (ball.runs === 4) batter.fours += 1;
    if (ball.runs === 6) batter.sixes += 1;
    if (ball.isWicket) batting.get(ball.dismissedPlayer).dismissedBy = ball.bowler;
    if (!bowling.has(ball.bowler)) bowling.set(ball.bowler, []);
    bowling.get(ball.bowler).push(ball);
  }
  return {
    batting: [...batting.values()],
    bowling: [...bowling].map(([name, list]) => {
      const { overs, runs, wickets } = summarise(list);
      return { name, overs, runs, wickets };
    }),
  };
}
