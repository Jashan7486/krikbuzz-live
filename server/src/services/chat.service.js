import { prisma } from '../db/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { isAbusive } from '../ai/moderation.js';
import { publishChat } from '../websocket/pubsub.js';

const withName = { user: { select: { name: true } } };

export const toPublicMessage = ({ user, ...message }) => ({ ...message, name: user.name });

async function requireMatch(matchId) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match) throw new HttpError(404, 'Match not found');
}

export async function postMessage(userId, matchId, text) {
  await requireMatch(matchId);
  // Nothing is stored or broadcast until moderation has approved it
  if (await isAbusive(text)) {
    throw new HttpError(422, 'Message blocked: it looks abusive');
  }
  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: { matchId, userId, text },
      include: withName,
    });
    await publishChat(tx, created.id);
    return created;
  });
  return toPublicMessage(message);
}

// The latest 50, oldest first
export async function recentMessages(matchId) {
  await requireMatch(matchId);
  const messages = await prisma.chatMessage.findMany({
    where: { matchId },
    include: withName,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return messages.reverse().map(toPublicMessage);
}

export const findMessage = (id) =>
  prisma.chatMessage.findUnique({ where: { id }, include: withName });
