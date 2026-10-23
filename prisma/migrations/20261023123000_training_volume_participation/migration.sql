-- v0.14: backward-compatible training metadata and attendance categories
CREATE TYPE "TrainingParticipation" AS ENUM ('UNRECORDED','PRESENT','JUSTIFIED_ABSENCE','UNJUSTIFIED_ABSENCE','CONDITIONED','INJURED','EXCUSED','SUSPENDED');
ALTER TABLE "TrainingSession" ADD COLUMN "equipment" TEXT;
ALTER TABLE "TrainingSession" ADD COLUMN "volumeValue" DOUBLE PRECISION;
ALTER TABLE "TrainingSession" ADD COLUMN "volumeUnit" VARCHAR(24) NOT NULL DEFAULT 'min';
ALTER TABLE "TrainingAttendance" ADD COLUMN "participation" "TrainingParticipation" NOT NULL DEFAULT 'UNRECORDED';
ALTER TABLE "TrainingAttendance" ADD COLUMN "volumeValue" DOUBLE PRECISION NOT NULL DEFAULT 0;
UPDATE "TrainingAttendance" SET "participation" = CASE WHEN "present" THEN 'PRESENT'::"TrainingParticipation" ELSE 'UNRECORDED'::"TrainingParticipation" END, "volumeValue" = CASE WHEN "present" THEN "minutes" ELSE 0 END;
