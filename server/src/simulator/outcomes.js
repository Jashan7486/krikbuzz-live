// Chances out of 100 for each kind of delivery
const OUTCOMES = [
  { weight: 30, runs: 0 },
  { weight: 30, runs: 1 },
  { weight: 9, runs: 2 },
  { weight: 1, runs: 3 },
  { weight: 12, runs: 4 },
  { weight: 6, runs: 6 },
  { weight: 5, runs: 0, isWicket: true },
  { weight: 5, runs: 0, extraType: 'WIDE' },
  { weight: 2, runs: 1, extraType: 'NO_BALL' },
];
const TOTAL = OUTCOMES.reduce((sum, o) => sum + o.weight, 0);

// rng is a parameter so tests can choose the outcome
export function randomOutcome(rng = Math.random) {
  let roll = rng() * TOTAL;
  const picked = OUTCOMES.find((o) => (roll -= o.weight) < 0) ?? OUTCOMES[0];
  const extraType = picked.extraType ?? 'NONE';
  return {
    runs: picked.runs,
    extraType,
    extras: extraType === 'NONE' ? 0 : 1,
    isLegal: extraType === 'NONE',
    isWicket: picked.isWicket ?? false,
  };
}
