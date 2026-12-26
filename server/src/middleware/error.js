import { HttpError } from '../utils/httpError.js';

// Prisma codes for "cannot reach or use the database right now"
const DB_DOWN = ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'];
const isDatabaseDown = (error) =>
  error.name === 'PrismaClientInitializationError'
  || DB_DOWN.includes(error.code)
  || /Can't reach database server|Server has closed the connection|terminating connection|ECONNREFUSED/.test(error.message);

export function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found'));
}

// Express recognises an error handler by its four arguments.
// Express 5 also sends errors from async handlers here automatically.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (!(error instanceof HttpError) && isDatabaseDown(error)) {
    console.error('Database unavailable:', error.message.trim().split('\n').at(-1));
    return res.status(503).json({ error: 'Service temporarily unavailable. Please retry.' });
  }

  const status = error.status ?? 500;
  if (status >= 500 && !(error instanceof HttpError)) console.error(error);

  // Never leak internal details for unexpected errors
  const message =
    error instanceof HttpError || status < 500 ? error.message : 'Internal server error';

  res.status(status).json({ error: message });
}
