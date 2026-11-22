CREATE TABLE "TacticalGameModel" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "season" VARCHAR(30),
  "description" TEXT,
  "principles" JSONB NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TacticalGameModel_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TacticalGameModel_clubId_isActive_updatedAt_idx"
  ON "TacticalGameModel"("clubId", "isActive", "updatedAt");

ALTER TABLE "TacticalGameModel"
  ADD CONSTRAINT "TacticalGameModel_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
