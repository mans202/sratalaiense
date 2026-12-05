-- v0.70: store the precise scheduled date/time for a competition round.
-- Existing startsAt/endsAt date-only values are intentionally preserved.
ALTER TABLE "CompetitionRound"
ADD COLUMN "scheduledAt" TIMESTAMP(3);
