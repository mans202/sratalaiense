-- v0.55: explicit origin for cross-team call-ups and append-only sports audit.
ALTER TABLE "MatchPlayerStat"
  ADD COLUMN IF NOT EXISTS "sourceTeamId" TEXT;

CREATE INDEX IF NOT EXISTS "MatchPlayerStat_sourceTeamId_idx"
  ON "MatchPlayerStat"("sourceTeamId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'MatchPlayerStat_sourceTeamId_fkey'
  ) THEN
    ALTER TABLE "MatchPlayerStat"
      ADD CONSTRAINT "MatchPlayerStat_sourceTeamId_fkey"
      FOREIGN KEY ("sourceTeamId") REFERENCES "Team"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SportsAuditLog" (
  "id" TEXT NOT NULL,
  "clubId" TEXT,
  "actorId" TEXT NOT NULL,
  "entityType" VARCHAR(40) NOT NULL,
  "entityId" VARCHAR(100) NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "before" JSONB,
  "after" JSONB,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SportsAuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SportsAuditLog_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "SportsAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "SportsAuditLog_clubId_createdAt_idx" ON "SportsAuditLog"("clubId","createdAt");
CREATE INDEX IF NOT EXISTS "SportsAuditLog_actorId_createdAt_idx" ON "SportsAuditLog"("actorId","createdAt");
CREATE INDEX IF NOT EXISTS "SportsAuditLog_entityType_entityId_createdAt_idx" ON "SportsAuditLog"("entityType","entityId","createdAt");

-- Enforce the append-only audit contract at the database boundary.
CREATE OR REPLACE FUNCTION sports_audit_log_reject_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Sports audit log is append-only';
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'SportsAuditLog_append_only'
      AND tgrelid = '"SportsAuditLog"'::regclass
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER "SportsAuditLog_append_only"
      BEFORE UPDATE OR DELETE ON "SportsAuditLog"
      FOR EACH ROW EXECUTE FUNCTION sports_audit_log_reject_mutation();
  END IF;
END $$;
