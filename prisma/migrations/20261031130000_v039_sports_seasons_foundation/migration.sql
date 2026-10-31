CREATE TABLE "SportsSeason" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "clubId" TEXT NOT NULL,
 "label" VARCHAR(9) NOT NULL,
 "startsAt" DATE NOT NULL,
 "endsAt" DATE NOT NULL,
 "isActive" BOOLEAN NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX "SportsSeason_clubId_label_key" ON "SportsSeason"("clubId", "label");
CREATE UNIQUE INDEX "SportsSeason_id_clubId_label_key" ON "SportsSeason"("id", "clubId", "label");
CREATE INDEX "SportsSeason_clubId_isActive_idx" ON "SportsSeason"("clubId", "isActive");
ALTER TABLE "SportsSeason" ADD CONSTRAINT "SportsSeason_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Team" ADD COLUMN "sportsSeasonId" TEXT;
CREATE INDEX "Team_sportsSeasonId_idx" ON "Team"("sportsSeasonId");
ALTER TABLE "Team" ADD CONSTRAINT "Team_sportsSeasonId_fkey" FOREIGN KEY ("sportsSeasonId", "clubId", "season") REFERENCES "SportsSeason"("id", "clubId", "label") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Team" ADD CONSTRAINT "Team_sportsSeason_owner_check" CHECK ("sportsSeasonId" IS NULL OR "clubId" IS NOT NULL);
