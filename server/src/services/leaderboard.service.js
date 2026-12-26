import { prisma } from '../db/prisma.js';

// Totals across every cycle of the match. Names only, never emails
export const leaderboard = (matchId) => prisma.$queryRaw`
  SELECT (RANK() OVER (ORDER BY COALESCE(SUM(p.points), 0) DESC))::int AS rank,
         u.id AS "userId",
         u.name,
         COALESCE(SUM(p.points), 0)::int AS points,
         COUNT(p.id)::int AS predictions,
         (COUNT(*) FILTER (WHERE p.points = 10))::int AS exact
  FROM "Prediction" p
  JOIN "User" u ON u.id = p."userId"
  WHERE p."matchId" = ${matchId}
  GROUP BY u.id, u.name
  ORDER BY points DESC, exact DESC, u.name, u.id
  LIMIT 50`;
