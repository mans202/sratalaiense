-- Training calendar and attendance. Apply after previous migrations.
CREATE TYPE "TrainingStatus" AS ENUM ('PLANNED', 'COMPLETED', 'CANCELLED');
CREATE TABLE "TrainingSession" (
 "id" TEXT NOT NULL,
 "teamId" TEXT NOT NULL,
 "startsAt" TIMESTAMP(3) NOT NULL,
 "durationMinutes" INTEGER NOT NULL,
 "location" VARCHAR(160),
 "objectives" TEXT,
 "status" "TrainingStatus" NOT NULL DEFAULT 'PLANNED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "TrainingSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TrainingSession_teamId_startsAt_idx" ON "TrainingSession"("teamId","startsAt");
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "TrainingAttendance" (
 "trainingId" TEXT NOT NULL,
 "athleteId" TEXT NOT NULL,
 "present" BOOLEAN NOT NULL DEFAULT false,
 "minutes" INTEGER NOT NULL DEFAULT 0,
 "coachNotes" TEXT,
 "updatedById" TEXT,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "TrainingAttendance_pkey" PRIMARY KEY ("trainingId","athleteId")
);
CREATE INDEX "TrainingAttendance_athleteId_idx" ON "TrainingAttendance"("athleteId");
ALTER TABLE "TrainingAttendance" ADD CONSTRAINT "TrainingAttendance_trainingId_fkey" FOREIGN KEY ("trainingId") REFERENCES "TrainingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainingAttendance" ADD CONSTRAINT "TrainingAttendance_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainingAttendance" ADD CONSTRAINT "TrainingAttendance_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
