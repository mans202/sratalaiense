ALTER TABLE "Team" ADD COLUMN "gameFormat" VARCHAR(3);
ALTER TABLE "Team" ADD CONSTRAINT "Team_gameFormat_check" CHECK ("gameFormat" IN ('F5', 'F7', 'F11') OR "gameFormat" IS NULL);
ALTER TABLE "TacticalGameModel" ADD COLUMN "teamId" TEXT;
ALTER TABLE "TacticalGameModel" ADD CONSTRAINT "TacticalGameModel_teamId_clubId_fkey"
  FOREIGN KEY ("teamId", "clubId") REFERENCES "Team"("id", "clubId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "TacticalGameModel_teamId_isActive_updatedAt_idx" ON "TacticalGameModel"("teamId", "isActive", "updatedAt");
