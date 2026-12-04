BEGIN;
-- v0.63: extend the existing email outbox to activity notifications.
-- Existing Announcement deliveries and all delivery history are retained.
ALTER TABLE "User"
  ADD COLUMN "activityEmailEnabled" BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE "ActivityNotification"
  ADD COLUMN "sourceType" VARCHAR(24),
  ADD COLUMN "sourceId" VARCHAR(100),
  ADD COLUMN "teamId" VARCHAR(100),
  ADD COLUMN "guardianAthleteIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "coachAssignmentTeamId" VARCHAR(100),
  ADD COLUMN "recipientContextVersion" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ActivityNotification"
  ADD CONSTRAINT "ActivityNotification_source_context_check"
  CHECK (
    ("recipientContextVersion" = 0 AND "sourceType" IS NULL AND "sourceId" IS NULL AND "teamId" IS NULL)
    OR
    ("recipientContextVersion" = 1
      AND "sourceType" IS NOT NULL
      AND "sourceType" IN ('MATCH', 'TRAINING', 'EVALUATION')
      AND (
        ("type" = 'CALLUP_PUBLISHED' AND "sourceType" = 'MATCH')
        OR ("type" = 'EVALUATION_PUBLISHED' AND "sourceType" = 'EVALUATION')
        OR ("type" = 'MATCH_CHANGED' AND "sourceType" = 'MATCH')
        OR ("type" = 'TRAINING_CHANGED' AND "sourceType" = 'TRAINING')
      )
      AND "sourceId" IS NOT NULL
      AND "teamId" IS NOT NULL
      AND ("coachAssignmentTeamId" IS NULL OR "coachAssignmentTeamId" = "teamId")
      AND (cardinality("guardianAthleteIds") > 0 OR "coachAssignmentTeamId" = "teamId"))
  );

ALTER TABLE "EmailDelivery"
  ALTER COLUMN "announcementId" DROP NOT NULL,
  ALTER COLUMN "announcementVersion" SET DEFAULT 1,
  ADD COLUMN "activityNotificationId" TEXT;

ALTER TABLE "EmailDelivery"
  ADD CONSTRAINT "EmailDelivery_activityNotificationId_fkey"
  FOREIGN KEY ("activityNotificationId")
  REFERENCES "ActivityNotification"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Exactly one source per delivery. Existing rows all retain announcementId.
ALTER TABLE "EmailDelivery"
  ADD CONSTRAINT "EmailDelivery_exactly_one_source_check"
  CHECK (("announcementId" IS NOT NULL AND "activityNotificationId" IS NULL) OR ("announcementId" IS NULL AND "activityNotificationId" IS NOT NULL));

-- Replace the former unconditional unique constraint with source-specific uniqueness.
ALTER TABLE "EmailDelivery"
  DROP CONSTRAINT IF EXISTS "EmailDelivery_announcementId_recipientId_key";
DROP INDEX IF EXISTS "EmailDelivery_announcementId_recipientId_key";

CREATE UNIQUE INDEX "EmailDelivery_announcementId_recipientId_key"
  ON "EmailDelivery"("announcementId", "recipientId");

CREATE UNIQUE INDEX "EmailDelivery_activityNotificationId_recipientId_key"
  ON "EmailDelivery"("activityNotificationId", "recipientId");

CREATE INDEX "ActivityNotification_sourceType_sourceId_idx"
  ON "ActivityNotification"("sourceType", "sourceId");

CREATE INDEX "ActivityNotification_teamId_createdAt_idx"
  ON "ActivityNotification"("teamId", "createdAt");

-- Existing ActivityNotification rows deliberately receive no email deliveries.
-- activityEmailEnabled defaults to FALSE for every existing and future user.

COMMIT;
