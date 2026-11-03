CREATE TABLE "CoachMonthlyPlan" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "coachId" TEXT NOT NULL,
  "month" DATE NOT NULL,
  "objectives" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CoachMonthlyPlan_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CoachMonthlyPlan_teamId_coachId_month_key"
  ON "CoachMonthlyPlan"("teamId","coachId","month");
CREATE INDEX "CoachMonthlyPlan_clubId_month_idx"
  ON "CoachMonthlyPlan"("clubId","month");
CREATE INDEX "CoachMonthlyPlan_coachId_month_idx"
  ON "CoachMonthlyPlan"("coachId","month");
ALTER TABLE "CoachMonthlyPlan"
  ADD CONSTRAINT "CoachMonthlyPlan_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CoachMonthlyPlan"
  ADD CONSTRAINT "CoachMonthlyPlan_teamId_clubId_fkey"
  FOREIGN KEY ("teamId","clubId") REFERENCES "Team"("id","clubId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CoachMonthlyPlan"
  ADD CONSTRAINT "CoachMonthlyPlan_coachId_fkey"
  FOREIGN KEY ("coachId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
