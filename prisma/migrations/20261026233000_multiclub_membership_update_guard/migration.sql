-- Prevent changing a team or athlete's tenant after roster links exist.
-- Additive guard; no existing data is rewritten.
CREATE OR REPLACE FUNCTION "sra_guard_roster_parent_tenant_change"() RETURNS trigger AS $$
BEGIN
  IF NEW."clubId" IS NOT DISTINCT FROM OLD."clubId" THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'Team' AND EXISTS (
    SELECT 1 FROM "TeamMembership" tm JOIN "Athlete" a ON a.id = tm."athleteId"
    WHERE tm."teamId" = NEW.id AND a."clubId" IS DISTINCT FROM NEW."clubId"
  ) THEN
    RAISE EXCEPTION 'cross-club roster after team reassignment' USING ERRCODE = '23514';
  END IF;
  IF TG_TABLE_NAME = 'Athlete' AND EXISTS (
    SELECT 1 FROM "TeamMembership" tm JOIN "Team" t ON t.id = tm."teamId"
    WHERE tm."athleteId" = NEW.id AND t."clubId" IS DISTINCT FROM NEW."clubId"
  ) THEN
    RAISE EXCEPTION 'cross-club roster after athlete reassignment' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "sra_guard_team_roster_tenant" BEFORE UPDATE OF "clubId" ON "Team"
FOR EACH ROW EXECUTE FUNCTION "sra_guard_roster_parent_tenant_change"();
CREATE TRIGGER "sra_guard_athlete_roster_tenant" BEFORE UPDATE OF "clubId" ON "Athlete"
FOR EACH ROW EXECUTE FUNCTION "sra_guard_roster_parent_tenant_change"();
