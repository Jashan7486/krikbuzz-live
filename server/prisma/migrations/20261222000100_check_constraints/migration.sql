-- Prisma's schema language has no CHECK constraints, so they are written in SQL.
ALTER TABLE "Match"
  ADD CONSTRAINT "Match_values_check"
  CHECK ("oversPerInnings" > 0 AND "cycle" >= 1 AND "currentInnings" IN (1, 2) AND "lastSeq" >= 0);

ALTER TABLE "Ball"
  ADD CONSTRAINT "Ball_values_check"
  CHECK ("seq" >= 1 AND "innings" IN (1, 2) AND "over" >= 1 AND "ballInOver" BETWEEN 1 AND 6
         AND "runs" BETWEEN 0 AND 6 AND "extras" >= 0),
  ADD CONSTRAINT "Ball_legal_check"
  CHECK ("isLegal" = ("extraType" = 'NONE'));

ALTER TABLE "Prediction"
  ADD CONSTRAINT "Prediction_values_check"
  CHECK ("innings" IN (1, 2) AND "over" >= 1 AND ("points" IS NULL OR "points" IN (0, 3, 10)));
