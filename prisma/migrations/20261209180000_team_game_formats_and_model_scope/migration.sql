ALTER TABLE "Team" ADD COLUMN "gameFormat" VARCHAR(3);
ALTER TABLE "TacticalGameModel" ADD COLUMN "teamId" TEXT;
ALTER TABLE "TacticalGameModel" ADD CONSTRAINT "TacticalGameModel_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "TacticalGameModel_teamId_isActive_updatedAt_idx" ON "TacticalGameModel"("teamId", "isActive", "updatedAt");
