import * as authService from '../services/auth.service.js';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';

export async function signup(req, res) {
  res.status(201).json(await authService.signup(req.body));
}

export async function login(req, res) {
  res.json(await authService.login(req.body));
}

export async function me(req, res) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw new HttpError(401, 'Account no longer exists');
  res.json({ user: authService.toPublicUser(user) });
}
