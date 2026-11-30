CREATE TABLE "Competition" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "season" VARCHAR(9) NOT NULL,
  "category" VARCHAR(80),
  "format" VARCHAR(40),
  "startsAt" DATE,
  "endsAt" DATE,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Competition_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CompetitionRound" (
  "id" TEXT NOT NULL,
  "competitionId" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "number" INTEGER NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "startsAt" DATE,
  "endsAt" DATE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CompetitionRound_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Venue" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "address" VARCHAR(300),
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Venue_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Competition_id_clubId_key" ON "Competition"("id", "clubId");
CREATE UNIQUE INDEX "Competition_clubId_name_season_key" ON "Competition"("clubId", "name", "season");
CREATE INDEX "Competition_clubId_isActive_season_idx" ON "Competition"("clubId", "isActive", "season");
CREATE UNIQUE INDEX "CompetitionRound_id_competitionId_clubId_key" ON "CompetitionRound"("id", "competitionId", "clubId");
CREATE UNIQUE INDEX "CompetitionRound_competitionId_number_key" ON "CompetitionRound"("competitionId", "number");
CREATE INDEX "CompetitionRound_clubId_startsAt_idx" ON "CompetitionRound"("clubId", "startsAt");
CREATE UNIQUE INDEX "Venue_id_clubId_key" ON "Venue"("id", "clubId");
CREATE INDEX "Venue_clubId_name_idx" ON "Venue"("clubId", "name");

ALTER TABLE "Competition" ADD CONSTRAINT "Competition_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompetitionRound" ADD CONSTRAINT "CompetitionRound_competitionId_clubId_fkey"
  FOREIGN KEY ("competitionId", "clubId") REFERENCES "Competition"("id", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Match" ADD COLUMN "competitionId" TEXT;
ALTER TABLE "Match" ADD COLUMN "roundId" TEXT;
ALTER TABLE "Match" ADD COLUMN "venueId" TEXT;
CREATE INDEX "Match_competitionId_roundId_idx" ON "Match"("competitionId", "roundId");
CREATE INDEX "Match_venueId_idx" ON "Match"("venueId");

ALTER TABLE "Match" ADD CONSTRAINT "Match_competitionId_clubId_fkey"
  FOREIGN KEY ("competitionId", "clubId") REFERENCES "Competition"("id", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Match" ADD CONSTRAINT "Match_roundId_competitionId_clubId_fkey"
  FOREIGN KEY ("roundId", "competitionId", "clubId") REFERENCES "CompetitionRound"("id", "competitionId", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Match" ADD CONSTRAINT "Match_venueId_clubId_fkey"
  FOREIGN KEY ("venueId", "clubId") REFERENCES "Venue"("id", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Competition" ADD CONSTRAINT "Competition_date_range_check"
  CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "startsAt" <= "endsAt");
ALTER TABLE "CompetitionRound" ADD CONSTRAINT "CompetitionRound_number_check"
  CHECK ("number" > 0);
ALTER TABLE "CompetitionRound" ADD CONSTRAINT "CompetitionRound_date_range_check"
  CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "startsAt" <= "endsAt");
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_coordinate_pair_check"
  CHECK (("latitude" IS NULL) = ("longitude" IS NULL));
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_latitude_range_check"
  CHECK ("latitude" IS NULL OR ("latitude" >= -90 AND "latitude" <= 90));
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_longitude_range_check"
  CHECK ("longitude" IS NULL OR ("longitude" >= -180 AND "longitude" <= 180));
ALTER TABLE "Match" ADD CONSTRAINT "Match_round_requires_competition_check"
  CHECK ("roundId" IS NULL OR "competitionId" IS NOT NULL);
