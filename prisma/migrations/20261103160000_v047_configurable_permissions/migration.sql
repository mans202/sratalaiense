CREATE TYPE "ClubPermissionArea" AS ENUM ('CLUB_SETTINGS','USERS','ATHLETES','TEAMS','PLANNING','TRAINING','MATCHES','EVALUATIONS','COMMUNICATIONS','FINANCE','FAMILY','TECHNICAL_COORDINATION');
CREATE TYPE "ClubPermissionAction" AS ENUM ('VIEW','CREATE','UPDATE','DELETE','PUBLISH','VALIDATE','MANAGE');
CREATE TABLE "ClubPermission" (
 "id" TEXT NOT NULL, "clubId" TEXT NOT NULL, "role" "Role" NOT NULL,
 "area" "ClubPermissionArea" NOT NULL, "action" "ClubPermissionAction" NOT NULL,
 "allowed" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "ClubPermission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClubPermission_clubId_role_area_action_key" ON "ClubPermission"("clubId","role","area","action");
CREATE INDEX "ClubPermission_clubId_role_idx" ON "ClubPermission"("clubId","role");
ALTER TABLE "ClubPermission" ADD CONSTRAINT "ClubPermission_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "ClubPermissionAudit" (
 "id" TEXT NOT NULL, "clubId" TEXT NOT NULL, "actorId" TEXT NOT NULL, "role" "Role" NOT NULL,
 "area" "ClubPermissionArea" NOT NULL, "action" "ClubPermissionAction" NOT NULL, "previous" BOOLEAN,
 "next" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ClubPermissionAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClubPermissionAudit_clubId_createdAt_idx" ON "ClubPermissionAudit"("clubId","createdAt");
CREATE INDEX "ClubPermissionAudit_actorId_createdAt_idx" ON "ClubPermissionAudit"("actorId","createdAt");
ALTER TABLE "ClubPermissionAudit" ADD CONSTRAINT "ClubPermissionAudit_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClubPermissionAudit" ADD CONSTRAINT "ClubPermissionAudit_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
