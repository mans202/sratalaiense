CREATE UNIQUE INDEX IF NOT EXISTS "Team_id_clubId_key" ON "Team"("id", "clubId");
CREATE TYPE "PlanningCycleKind" AS ENUM ('MACRO', 'MESO', 'MICRO');
CREATE TABLE "PlanningCycle" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "clubId" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "kind" "PlanningCycleKind" NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "startsAt" DATE NOT NULL,
  "endsAt" DATE NOT NULL,
  "objectives" TEXT,
  "parentId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "PlanningCycle_id_teamId_clubId_key" ON "PlanningCycle"("id", "teamId", "clubId");
ALTER TABLE "PlanningCycle" ADD CONSTRAINT "PlanningCycle_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanningCycle" ADD CONSTRAINT "PlanningCycle_teamId_fkey" FOREIGN KEY ("teamId", "clubId") REFERENCES "Team"("id", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanningCycle" ADD CONSTRAINT "PlanningCycle_parentId_fkey" FOREIGN KEY ("parentId", "teamId", "clubId") REFERENCES "PlanningCycle"("id", "teamId", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "PlanningCycle_clubId_teamId_startsAt_idx" ON "PlanningCycle"("clubId", "teamId", "startsAt");
CREATE INDEX "PlanningCycle_parentId_idx" ON "PlanningCycle"("parentId");
ALTER TABLE "TrainingSession" ADD COLUMN "planningCycleId" TEXT;
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_planningCycleId_fkey" FOREIGN KEY ("planningCycleId", "teamId", "clubId") REFERENCES "PlanningCycle"("id", "teamId", "clubId") ON DELETE RESTRICT ON UPDATE CASCADE;
