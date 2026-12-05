-- v0.71: additive match-sheet lifecycle and logical archive.
-- Legacy match statuses and all existing match/player data remain unchanged.
CREATE TYPE "MatchSheetStatus" AS ENUM ('OPEN', 'CLOSED');

ALTER TABLE "Match"
  ADD COLUMN "sheetStatus" "MatchSheetStatus" NOT NULL DEFAULT 'OPEN',
  ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Match_clubId_archivedAt_kickoff_idx"
  ON "Match"("clubId", "archivedAt", "kickoff");

-- New matches may only use active operational statuses. Existing legacy
-- POSTPONED/CANCELLED rows remain readable and may retain their current value.
CREATE OR REPLACE FUNCTION sra_guard_match_lifecycle()
RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW."status" IN ('POSTPONED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Legacy match statuses cannot be used for new matches';
    END IF;
    IF NEW."sheetStatus" <> 'OPEN' OR NEW."archivedAt" IS NOT NULL THEN
      RAISE EXCEPTION 'New match sheets must start open and unarchived';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW."status" IN ('POSTPONED', 'CANCELLED')
       AND NEW."status" IS DISTINCT FROM OLD."status" THEN
      RAISE EXCEPTION 'Legacy match statuses cannot be newly assigned';
    END IF;

    IF OLD."sheetStatus" = 'CLOSED' OR OLD."archivedAt" IS NOT NULL
       OR (OLD."sheetStatus" = 'OPEN' AND NEW."sheetStatus" = 'CLOSED')
       OR (OLD."archivedAt" IS NULL AND NEW."archivedAt" IS NOT NULL) THEN
      IF (to_jsonb(NEW) - ARRAY['sheetStatus', 'archivedAt', 'updatedAt'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['sheetStatus', 'archivedAt', 'updatedAt']) THEN
        RAISE EXCEPTION 'Match sheet is closed or archived; reopen it before editing';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Match_lifecycle_guard"
BEFORE INSERT OR UPDATE ON "Match"
FOR EACH ROW EXECUTE FUNCTION sra_guard_match_lifecycle();

-- Child statistics/call-ups are guarded in the database too. FOR UPDATE
-- serializes these writes against concurrent close/archive transitions.
CREATE OR REPLACE FUNCTION sra_guard_match_player_stat_lifecycle()
RETURNS trigger AS $$
DECLARE
  parent_status "MatchSheetStatus";
  parent_archived_at TIMESTAMP(3);
  target_match_id TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW."matchId" IS DISTINCT FROM OLD."matchId" THEN
      SELECT "sheetStatus", "archivedAt"
        INTO parent_status, parent_archived_at
        FROM "Match"
        WHERE "id" = OLD."matchId"
        FOR UPDATE;
      IF NOT FOUND OR parent_status = 'CLOSED' OR parent_archived_at IS NOT NULL THEN
        RAISE EXCEPTION 'Match sheet is closed or archived; reopen it before editing';
      END IF;
    END IF;
  END IF;

  target_match_id := CASE WHEN TG_OP = 'DELETE' THEN OLD."matchId" ELSE NEW."matchId" END;
  SELECT "sheetStatus", "archivedAt"
    INTO parent_status, parent_archived_at
    FROM "Match"
    WHERE "id" = target_match_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Parent match does not exist';
  END IF;
  IF parent_status = 'CLOSED' OR parent_archived_at IS NOT NULL THEN
    RAISE EXCEPTION 'Match sheet is closed or archived; reopen it before editing';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "MatchPlayerStat_lifecycle_guard"
BEFORE INSERT OR UPDATE OR DELETE ON "MatchPlayerStat"
FOR EACH ROW EXECUTE FUNCTION sra_guard_match_player_stat_lifecycle();

-- Physical deletion is intentionally disabled: match history is retained.
CREATE OR REPLACE FUNCTION sra_prevent_match_physical_delete()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Physical match deletion is disabled; archive the match instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Match_no_physical_delete"
BEFORE DELETE ON "Match"
FOR EACH ROW EXECUTE FUNCTION sra_prevent_match_physical_delete();
