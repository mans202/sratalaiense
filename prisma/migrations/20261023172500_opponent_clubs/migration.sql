CREATE TABLE "OpponentClub" ("id" TEXT NOT NULL, "name" VARCHAR(120) NOT NULL, "logoDataUrl" TEXT, "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "OpponentClub_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "OpponentClub_name_key" ON "OpponentClub"("name");
ALTER TABLE "Match" ADD COLUMN "opponentClubId" TEXT;
CREATE INDEX "Match_opponentClubId_idx" ON "Match"("opponentClubId");
ALTER TABLE "Match" ADD CONSTRAINT "Match_opponentClubId_fkey" FOREIGN KEY ("opponentClubId") REFERENCES "OpponentClub"("id") ON DELETE SET NULL ON UPDATE CASCADE;
