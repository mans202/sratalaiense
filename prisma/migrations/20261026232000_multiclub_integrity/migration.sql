-- v0.32 additive integrity gate. Apply only after verified backup and review.
-- Existing NULL tenant keys remain allowed while flag OFF legacy writes are supported.
-- Composite keys prevent linking a tenant-owned child to a different tenant parent.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['Athlete','Team','OpponentClub','Evaluation','Announcement','FinanceRecurrence','FinanceCharge','FinancePayment','Match','TrainingSession']
  LOOP
    EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT', t, t || '_clubId_fkey');
    EXECUTE format('CREATE UNIQUE INDEX %I ON %I ("id", "clubId")', t || '_id_clubId_key', t);
  END LOOP;
END $$;

-- Direct tenant-owned references must agree with their parent tenant.
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_athlete_tenant_fkey" FOREIGN KEY ("athleteId","clubId") REFERENCES "Athlete"("id","clubId");
ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_team_tenant_fkey" FOREIGN KEY ("teamId","clubId") REFERENCES "Team"("id","clubId");
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_team_tenant_fkey" FOREIGN KEY ("teamId","clubId") REFERENCES "Team"("id","clubId");
ALTER TABLE "FinanceRecurrence" ADD CONSTRAINT "FinanceRecurrence_athlete_tenant_fkey" FOREIGN KEY ("athleteId","clubId") REFERENCES "Athlete"("id","clubId");
ALTER TABLE "FinanceCharge" ADD CONSTRAINT "FinanceCharge_athlete_tenant_fkey" FOREIGN KEY ("athleteId","clubId") REFERENCES "Athlete"("id","clubId");
ALTER TABLE "FinanceCharge" ADD CONSTRAINT "FinanceCharge_recurrence_tenant_fkey" FOREIGN KEY ("recurrenceId","clubId") REFERENCES "FinanceRecurrence"("id","clubId");
ALTER TABLE "FinancePayment" ADD CONSTRAINT "FinancePayment_charge_tenant_fkey" FOREIGN KEY ("chargeId","clubId") REFERENCES "FinanceCharge"("id","clubId");
ALTER TABLE "Match" ADD CONSTRAINT "Match_team_tenant_fkey" FOREIGN KEY ("teamId","clubId") REFERENCES "Team"("id","clubId");
ALTER TABLE "Match" ADD CONSTRAINT "Match_opponent_tenant_fkey" FOREIGN KEY ("opponentClubId","clubId") REFERENCES "OpponentClub"("id","clubId");
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_team_tenant_fkey" FOREIGN KEY ("teamId","clubId") REFERENCES "Team"("id","clubId");

-- Prevent cross-club team memberships even though the join table has no clubId.
CREATE OR REPLACE FUNCTION "sra_validate_team_membership_tenant"() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Team" t JOIN "Athlete" a ON a.id = NEW."athleteId"
    WHERE t.id = NEW."teamId" AND t."clubId" IS NOT DISTINCT FROM a."clubId"
  ) THEN
    RAISE EXCEPTION 'cross-club team membership rejected' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "sra_team_membership_tenant" BEFORE INSERT OR UPDATE ON "TeamMembership"
FOR EACH ROW EXECUTE FUNCTION "sra_validate_team_membership_tenant"();
