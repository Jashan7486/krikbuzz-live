import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  summarise, formatOvers, isInningsComplete, battingState,
} from '../src/services/scoring.service.js';

const ball = (over = {}) => ({
  runs: 0, extras: 0, isLegal: true, isWicket: false, dismissedPlayer: null, ...over,
});
const lineup = ['A', 'B', 'C', 'D'];

test('wides and no-balls add runs but are not legal deliveries', () => {
  const score = summarise([
    ball({ runs: 4 }),
    ball({ extras: 1, isLegal: false }), // wide
    ball({ runs: 2, extras: 1, isLegal: false }), // no-ball hit for two
    ball({ isWicket: true }),
  ]);
  assert.deepEqual(score, {
    runs: 8, wickets: 1, extras: 2, legalBalls: 2, overs: '0.2', runRate: 24,
  });
});

test('overs and run rate', () => {
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(23), '3.5');
  assert.equal(summarise([]).runRate, 0);
});

test('an innings ends on overs, ten wickets or a successful chase', () => {
  const base = { runs: 50, wickets: 2, legalBalls: 30 };
  assert.equal(isInningsComplete(base, 20), false);
  assert.equal(isInningsComplete({ ...base, legalBalls: 120 }, 20), true);
  assert.equal(isInningsComplete({ ...base, wickets: 10 }, 20), true);
  assert.equal(isInningsComplete(base, 20, 50), true);
  assert.equal(isInningsComplete(base, 20, 51), false);
});

test('strike rotates on odd runs, at over end and after wickets', () => {
  assert.equal(battingState([ball({ runs: 1 })], lineup).striker, 'B');
  const over = Array.from({ length: 6 }, () => ball());
  assert.equal(battingState(over, lineup).striker, 'B');
  const wicket = [ball({ isWicket: true, dismissedPlayer: 'A' })];
  assert.deepEqual(battingState(wicket, lineup), { striker: 'C', nonStriker: 'B' });
});
