import { HttpError } from '../utils/httpError.js';

const WINDOW_MS = 10_000;

// Sliding window per user: at most `limit` attempts in any 10 seconds. Blocked and
// abusive messages count too, so spam cannot use up the AI quota.
// Kept in memory; with several servers this would move to Redis
export function createChatRateLimit(limit = 5) {
  const attempts = new Map(); // userId -> timestamps

  setInterval(() => {
    for (const [userId, times] of attempts) {
      if (Date.now() - times.at(-1) >= WINDOW_MS) attempts.delete(userId);
    }
  }, WINDOW_MS).unref();

  return (req, res, next) => {
    const now = Date.now();
    const recent = (attempts.get(req.user.id) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= limit) {
      res.set('Retry-After', String(Math.ceil((recent[0] + WINDOW_MS - now) / 1000)));
      return next(new HttpError(429, 'Too many requests. Wait a few seconds.'));
    }
    attempts.set(req.user.id, [...recent, now]);
    next();
  };
}
