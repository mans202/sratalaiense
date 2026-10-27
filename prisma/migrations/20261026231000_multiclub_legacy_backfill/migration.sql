-- v0.32 staged migration: do NOT apply in production without verified backup and approval.
-- This migration explicitly assigns all existing records to SR Atalaiense.
-- It must run AFTER 20261026230000_multiclub_foundation.
INSERT INTO "Club" ("id", "slug", "name", "isActive", "createdAt", "updatedAt")
VALUES ('sra-legacy-club', 'sr-atalaiense', 'SR Atalaiense', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "ClubMembership" ("clubId", "userId", "role", "isActive", "createdAt")
SELECT c."id", u."id", u."role", u."isActive", CURRENT_TIMESTAMP
FROM "User" u CROSS JOIN "Club" c WHERE c."slug" = 'sr-atalaiense'
ON CONFLICT ("clubId", "userId") DO NOTHING;

-- Add tenant ownership to all independent parent records.
ALTER TABLE "Athlete" ADD COLUMN "clubId" TEXT;
ALTER TABLE "Team" ADD COLUMN "clubId" TEXT;
ALTER TABLE "OpponentClub" ADD COLUMN "clubId" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN "clubId" TEXT;
ALTER TABLE "Announcement" ADD COLUMN "clubId" TEXT;
ALTER TABLE "FinanceRecurrence" ADD COLUMN "clubId" TEXT;
ALTER TABLE "FinanceCharge" ADD COLUMN "clubId" TEXT;
ALTER TABLE "FinancePayment" ADD COLUMN "clubId" TEXT;
ALTER TABLE "Match" ADD COLUMN "clubId" TEXT;
ALTER TABLE "TrainingSession" ADD COLUMN "clubId" TEXT;

UPDATE "Athlete" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "Team" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "OpponentClub" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "Evaluation" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "Announcement" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "FinanceRecurrence" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "FinanceCharge" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "FinancePayment" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "Match" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;
UPDATE "TrainingSession" SET "clubId" = (SELECT "id" FROM "Club" WHERE "slug"='sr-atalaiense') WHERE "clubId" IS NULL;

-- Retain nullable columns until all existing and background code paths write clubId.
CREATE INDEX "Athlete_clubId_idx" ON "Athlete"("clubId");
CREATE INDEX "Team_clubId_idx" ON "Team"("clubId");
CREATE INDEX "Evaluation_clubId_idx" ON "Evaluation"("clubId");
CREATE INDEX "Announcement_clubId_idx" ON "Announcement"("clubId");
CREATE INDEX "FinanceCharge_clubId_idx" ON "FinanceCharge"("clubId");
CREATE INDEX "FinancePayment_clubId_idx" ON "FinancePayment"("clubId");
CREATE INDEX "FinanceRecurrence_clubId_idx" ON "FinanceRecurrence"("clubId");
CREATE INDEX "OpponentClub_clubId_idx" ON "OpponentClub"("clubId");
CREATE INDEX "Match_clubId_idx" ON "Match"("clubId");
CREATE INDEX "TrainingSession_clubId_idx" ON "TrainingSession"("clubId");
