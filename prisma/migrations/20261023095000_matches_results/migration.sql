CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED','COMPLETED','POSTPONED','CANCELLED');
CREATE TABLE "Match" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "teamId" TEXT NOT NULL,
 "opponent" VARCHAR(120) NOT NULL,
 "competition" VARCHAR(120),
 "round" VARCHAR(80),
 "venue" VARCHAR(160),
 "kickoff" TIMESTAMP(3) NOT NULL,
 "isHome" BOOLEAN NOT NULL DEFAULT true,
 "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
 "goalsFor" INTEGER,
 "goalsAgainst" INTEGER,
 "notes" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Match_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Match_teamId_kickoff_idx" ON "Match"("teamId","kickoff");
CREATE TABLE "MatchPlayerStat" (
 "matchId" TEXT NOT NULL,
 "athleteId" TEXT NOT NULL,
 "calledUp" BOOLEAN NOT NULL DEFAULT true,
 "played" BOOLEAN NOT NULL DEFAULT false,
 "starter" BOOLEAN NOT NULL DEFAULT false,
 "minutes" INTEGER NOT NULL DEFAULT 0,
 "goals" INTEGER NOT NULL DEFAULT 0,
 "assists" INTEGER NOT NULL DEFAULT 0,
 "rating" DOUBLE PRECISION,
 "notes" TEXT,
 CONSTRAINT "MatchPlayerStat_pkey" PRIMARY KEY ("matchId","athleteId"),
 CONSTRAINT "MatchPlayerStat_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "MatchPlayerStat_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MatchPlayerStat_athleteId_idx" ON "MatchPlayerStat"("athleteId");
