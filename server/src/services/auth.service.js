import bcrypt from 'bcrypt';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { signToken } from './token.service.js';

const SALT_ROUNDS = 12;

// Compared against when the email is unknown, so both login failures take
// about the same time and do not reveal which emails are registered
const DUMMY_HASH = bcrypt.hashSync('no-such-user', SALT_ROUNDS);

// Never send passwordHash to the client
export const toPublicUser = (user) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role.toLowerCase(),
});

const session = (user) => ({ token: signToken(user), user: toPublicUser(user) });

export async function signup({ email, password, name }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  try {
    const user = await prisma.user.create({ data: { email, name, passwordHash } });
    return session(user);
  } catch (error) {
    // The unique index decides, so two simultaneous signups cannot both succeed
    if (error.code === 'P2002') throw new HttpError(409, 'Email is already registered');
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, 'Invalid email or password');
  return session(user);
}
