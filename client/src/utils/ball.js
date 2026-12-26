export function ballToken(ball) {
  if (ball.isWicket) return { text: 'W', label: 'Wicket', style: 'bg-out text-pitch' };
  if (ball.extraType === 'WIDE') return { text: 'Wd', label: 'Wide', style: 'border border-muted text-muted' };
  if (ball.extraType === 'NO_BALL') {
    return { text: `${ball.runs}nb`, label: `No-ball plus ${ball.runs}`, style: 'border border-six text-six' };
  }
  const label = `${ball.runs} run${ball.runs === 1 ? '' : 's'}`;
  const style = ball.runs === 4 ? 'bg-four text-pitch'
    : ball.runs === 6 ? 'bg-six text-pitch' : 'bg-line text-white';
  return { text: String(ball.runs), label, style };
}

export const overNumber = (ball) => `${ball.over - 1}.${ball.ballInOver}`;
