ALTER TABLE "Venue"
  ADD COLUMN "opponentClubId" TEXT,
  ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Venue"
  ADD CONSTRAINT "Venue_opponentClubId_fkey"
  FOREIGN KEY ("opponentClubId") REFERENCES "OpponentClub"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Venue_clubId_opponentClubId_isDefault_idx"
  ON "Venue"("clubId", "opponentClubId", "isDefault");

CREATE UNIQUE INDEX "Venue_one_default_per_opponent_idx"
  ON "Venue"("clubId", "opponentClubId")
  WHERE "isDefault" = true AND "opponentClubId" IS NOT NULL;

ALTER TABLE "Venue"
  ADD CONSTRAINT "Venue_default_requires_opponent_check"
  CHECK ("isDefault" = false OR "opponentClubId" IS NOT NULL);

