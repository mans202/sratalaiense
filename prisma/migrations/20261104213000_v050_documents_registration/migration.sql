CREATE TYPE "AthleteDocumentKind" AS ENUM (
  'REGISTRATION_FORM',
  'RESPONSIBILITY_TERM',
  'MEDICAL_CONSENT',
  'IDENTITY_DOCUMENT'
);

CREATE TYPE "AthleteDocumentStatus" AS ENUM (
  'MISSING',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
  'EXPIRED'
);

CREATE UNIQUE INDEX "Athlete_id_clubId_key" ON "Athlete"("id", "clubId");

CREATE TABLE "AthleteDocument" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "athleteId" TEXT NOT NULL,
  "kind" "AthleteDocumentKind" NOT NULL,
  "status" "AthleteDocumentStatus" NOT NULL DEFAULT 'MISSING',
  "isRequired" BOOLEAN NOT NULL DEFAULT TRUE,
  "dueAt" DATE,
  "retentionUntil" DATE,
  "consentAt" TIMESTAMP(3),
  "blobPath" VARCHAR(500),
  "mimeType" VARCHAR(80),
  "sizeBytes" INTEGER,
  "uploadedById" TEXT,
  "uploadedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" VARCHAR(300),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AthleteDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AthleteDocument_size_positive" CHECK ("sizeBytes" IS NULL OR "sizeBytes" > 0),
  CONSTRAINT "AthleteDocument_submission_has_blob" CHECK ("status" <> 'SUBMITTED' OR "blobPath" IS NOT NULL)
);

CREATE UNIQUE INDEX "AthleteDocument_clubId_athleteId_kind_key" ON "AthleteDocument"("clubId", "athleteId", "kind");
CREATE INDEX "AthleteDocument_clubId_status_updatedAt_idx" ON "AthleteDocument"("clubId", "status", "updatedAt");
CREATE INDEX "AthleteDocument_athleteId_status_idx" ON "AthleteDocument"("athleteId", "status");

ALTER TABLE "AthleteDocument"
  ADD CONSTRAINT "AthleteDocument_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AthleteDocument"
  ADD CONSTRAINT "AthleteDocument_athleteId_fkey"
  FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AthleteDocument"
  ADD CONSTRAINT "AthleteDocument_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AthleteDocument"
  ADD CONSTRAINT "AthleteDocument_reviewedById_fkey"
  FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
