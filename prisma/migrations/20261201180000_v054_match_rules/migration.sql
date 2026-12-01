ALTER TABLE "Competition"
  ADD COLUMN "gameFormat" VARCHAR(3),
  ADD COLUMN "durationMinutes" INTEGER;

ALTER TABLE "Match"
  ADD COLUMN "durationMinutes" INTEGER,
  ADD COLUMN "ownGoalsFor" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "MatchPlayerStat"
  ADD COLUMN "ownGoals" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Competition"
  ADD CONSTRAINT "Competition_gameFormat_check"
    CHECK ("gameFormat" IS NULL OR "gameFormat" IN ('F11', 'F7', 'F5')),
  ADD CONSTRAINT "Competition_durationMinutes_check"
    CHECK ("durationMinutes" IS NULL OR ("durationMinutes" >= 1 AND "durationMinutes" <= 150));

ALTER TABLE "Match"
  ADD CONSTRAINT "Match_durationMinutes_check"
    CHECK ("durationMinutes" IS NULL OR ("durationMinutes" >= 1 AND "durationMinutes" <= 150)),
  ADD CONSTRAINT "Match_ownGoalsFor_check"
    CHECK ("ownGoalsFor" >= 0 AND "ownGoalsFor" <= 99);

ALTER TABLE "MatchPlayerStat"
  ADD CONSTRAINT "MatchPlayerStat_ownGoals_check"
    CHECK ("ownGoals" >= 0 AND "ownGoals" <= 99);