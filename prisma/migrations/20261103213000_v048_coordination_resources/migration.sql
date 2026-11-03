CREATE TABLE "Exercise" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "category" VARCHAR(80) NOT NULL,
  "description" TEXT,
  "durationMinutes" INTEGER,
  "equipment" TEXT,
  "coachingPoints" TEXT,
  "isRecommended" BOOLEAN NOT NULL DEFAULT false,
  "recommendationNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Exercise_clubId_isRecommended_category_idx"
  ON "Exercise"("clubId","isRecommended","category");
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ClubTrainingMethodology" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "offensiveOrganization" TEXT,
  "defensiveOrganization" TEXT,
  "attackingTransitions" TEXT,
  "defensiveTransitions" TEXT,
  "attackingSetPieces" TEXT,
  "defensiveSetPieces" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ClubTrainingMethodology_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClubTrainingMethodology_clubId_key" ON "ClubTrainingMethodology"("clubId");
ALTER TABLE "ClubTrainingMethodology" ADD CONSTRAINT "ClubTrainingMethodology_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "TechnicalCalendarEvent" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "kind" VARCHAR(32) NOT NULL,
  "description" TEXT,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "location" VARCHAR(160),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TechnicalCalendarEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TechnicalCalendarEvent_clubId_startsAt_idx"
  ON "TechnicalCalendarEvent"("clubId","startsAt");
ALTER TABLE "TechnicalCalendarEvent" ADD CONSTRAINT "TechnicalCalendarEvent_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
