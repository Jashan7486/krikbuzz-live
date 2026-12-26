import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { groqChat } from './groq.js';
import { SQUADS } from '../simulator/squads.js';
import { publishCommentary } from '../websocket/pubsub.js';

const BACKOFF_MS = 10 * 60 * 1000;

// Always correct, because it is built only from the stored ball
export function templateLine(ball) {
  const who = `${ball.bowler} to ${ball.batsman}`;
  if (ball.isWicket) return `${who}: OUT! ${ball.dismissedPlayer} is dismissed.`;
  if (ball.extraType === 'WIDE') return `${who}: wide, one extra run.`;
  const runs = ['no run', '1 run', '2 runs', '3 runs', 'FOUR', '5 runs', 'SIX'][ball.runs];
  if (ball.extraType === 'NO_BALL') return `${who}: no-ball, ${runs} off the bat plus one extra.`;
  return `${who}: ${runs}.`;
}

// Rejects AI lines that mention something the ball data does not contain
export function isGrounded(line, ball) {
  if (!line || line.length > 180 || /[\n\d]/.test(line)) return false;
  const text = line.toLowerCase();
  const involved = [ball.batsman, ball.bowler];
  const otherPlayer = SQUADS.flat()
    .filter((name) => !involved.includes(name))
    .some((name) => name.toLowerCase().split(' ').slice(0, 2)
      .some((part) => part.length > 2 && new RegExp(`\\b${part}\\b`).test(text)));
  if (otherPlayer) return false;

  // Shot types, field positions, dismissal types and history are never recorded
  if (/\b(cover|drive|pull|cut|sweep|hook|midwicket|mid-on|mid-off|point|leg side|off side|yorker|bouncer|carv|rope|launch|loft|flick|glid|edge|slog|punch|tuck|nudg|smash|deep|through|past|bat ahead|caught|lbw|stumped|run out|catch|fielder|crowd|century|fifty|hat-trick|again|consecutive)/.test(text)) return false;
  if (!ball.isWicket && /\b(wicket|out|dismiss|gone)/.test(text)) return false;
  if (ball.runs !== 4 && /\b(four|boundary)/.test(text) && ball.runs !== 6) return false;
  if (ball.runs !== 6 && /\b(six|maximum)/.test(text)) return false;
  return true;
}

export function createCommentator({ gapMs = env.COMMENTARY_AI_GAP_MS } = {}) {
  let nextAiAt = 0;

  async function aiLine(ball) {
    if (!env.GROQ_API_KEY || Date.now() < nextAiAt) return null; // protect the quota
    nextAiAt = Date.now() + gapMs;
    const model = env.GROQ_COMMENTARY_MODEL;
    try {
      const content = await groqChat({
        model,
        messages: [
          {
            role: 'system',
            content: 'Rewrite the delivery in the JSON as ONE short, plain commentary sentence. '
              + 'State only what the JSON says. Do not use digits. Never describe how the ball '
              + 'was bowled, how the shot was played or where it went.',
          },
          { role: 'user', content: JSON.stringify({ result: templateLine(ball) }) },
        ],
        ...(model.startsWith('qwen') && { reasoning_effort: 'none' }),
        max_completion_tokens: 200,
      }, { timeoutMs: 4000 });
      const line = content.trim().replace(/^"|"$/g, '');
      return isGrounded(line, ball) ? line : null;
    } catch (error) {
      console.error('AI commentary skipped:', error.message);
      if (error.message.includes('429')) nextAiAt = Date.now() + Math.max(gapMs, BACKOFF_MS);
      return null;
    }
  }

  // Never throws: a commentary problem must not affect the match
  return async function commentate(ball) {
    try {
      const ai = await aiLine(ball);
      const stored = await prisma.ball.findUnique({
        where: { matchId_seq: { matchId: ball.matchId, seq: ball.seq } },
        select: { id: true },
      });
      if (!stored) return;
      await prisma.$transaction(async (tx) => {
        await tx.commentary.create({
          data: { ballId: stored.id, text: ai ?? templateLine(ball), source: ai ? 'ai' : 'template' },
        });
        await publishCommentary(tx, stored.id);
      });
    } catch (error) {
      console.error('Commentary failed:', error.message);
    }
  };
}
