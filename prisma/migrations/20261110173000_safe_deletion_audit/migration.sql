CREATE TABLE "SafeDeletionAudit" (
  "id" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "targetKind" VARCHAR(64) NOT NULL,
  "targetId" VARCHAR(128) NOT NULL,
  "targetLabel" VARCHAR(200) NOT NULL,
  "clubId" VARCHAR(128),
  "dependencies" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SafeDeletionAudit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SafeDeletionAudit_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SafeDeletionAudit_actorId_createdAt_idx" ON "SafeDeletionAudit"("actorId", "createdAt");
CREATE INDEX "SafeDeletionAudit_targetKind_targetId_idx" ON "SafeDeletionAudit"("targetKind", "targetId");
