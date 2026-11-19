-- v0.50.1: backfill evaluations created after the original multi-club migration.
-- Only assign a tenant when the athlete and (when present) team agree on the same club.
UPDATE "Evaluation" e
SET "clubId" = a."clubId"
FROM "Athlete" a, "Team" t
WHERE e."athleteId" = a."id"
  AND e."teamId" = t."id"
  AND e."clubId" IS NULL
  AND a."clubId" IS NOT NULL
  AND t."clubId" = a."clubId";

-- Evaluations without a team can safely inherit the athlete's club.
UPDATE "Evaluation" e
SET "clubId" = a."clubId"
FROM "Athlete" a
WHERE e."athleteId" = a."id"
  AND e."teamId" IS NULL
  AND e."clubId" IS NULL
  AND a."clubId" IS NOT NULL;
