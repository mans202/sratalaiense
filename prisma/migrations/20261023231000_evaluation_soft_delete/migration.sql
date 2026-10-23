ALTER TABLE "Evaluation" ADD COLUMN "deletedAt" TIMESTAMP(3), ADD COLUMN "deletedById" TEXT;
CREATE INDEX "Evaluation_deletedAt_idx" ON "Evaluation"("deletedAt");
