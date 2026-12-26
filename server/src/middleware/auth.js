import { prisma } from '../db/prisma.js';
import { verifyToken } from '../services/token.service.js';
import { HttpError } from '../utils/httpError.js';

// 401: we do not know who you are
export function authenticate(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Authentication required'));
  }
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    return next(new HttpError(401, 'Invalid or expired token'));
  }
  next();
}

// 403: we know who you are, but you are not allowed.
// Use after authenticate. The role is read from the database, so removing
// someone's admin role takes effect at once, not when their token expires.
export async function requireAdmin(req, res, next) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { role: true },
  });
  if (user?.role !== 'ADMIN') throw new HttpError(403, 'Admin access required');
  next();
}
