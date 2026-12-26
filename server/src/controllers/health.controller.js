import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';

// The contract requires exactly this body
export function health(req, res) {
  res.json({ status: 'ok' });
}

export async function databaseHealth(req, res) {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    console.error('Database check failed:', error.message);
    throw new HttpError(503, 'Database unavailable');
  }
  res.json({ status: 'ok', database: 'connected' });
}
