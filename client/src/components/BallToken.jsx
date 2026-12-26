import { ballToken } from '../utils/ball.js';

export default function BallToken({ ball, animate }) {
  const token = ballToken(ball);
  return (
    <span
      role="img"
      aria-label={token.label}
      className={`inline-grid size-10 shrink-0 place-items-center rounded-full font-score text-xl font-bold ${token.style} ${animate ? 'arrive' : ''}`}
    >
      {token.text}
    </span>
  );
}
