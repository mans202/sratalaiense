-- Preserve every existing association. Ambiguities require explicit resolution.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM "ClubMembership" m JOIN "User" u ON u.id=m."userId"
 WHERE u.role <> 'SUPER_ADMIN' GROUP BY m."userId" HAVING count(*)>1)
 THEN RAISE EXCEPTION 'SINGLE_CLUB_PREFLIGHT: non-global users have multiple club associations'; END IF;
END $$;

CREATE FUNCTION sra_single_club_membership() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE account_role "Role";
BEGIN
 SELECT role INTO account_role FROM "User" WHERE id=NEW."userId" FOR UPDATE;
 IF account_role <> 'SUPER_ADMIN' AND EXISTS (
 SELECT 1 FROM "ClubMembership" m WHERE m."userId"=NEW."userId"
 AND m."clubId"<>NEW."clubId")
 THEN RAISE EXCEPTION 'SINGLE_CLUB_USER: already associated with another club' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sra_single_club_membership_guard BEFORE INSERT OR UPDATE ON "ClubMembership"
FOR EACH ROW EXECUTE FUNCTION sra_single_club_membership();

CREATE FUNCTION sra_single_club_role() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.role <> 'SUPER_ADMIN' AND (SELECT count(*) FROM "ClubMembership" WHERE "userId"=NEW.id)>1
 THEN RAISE EXCEPTION 'SINGLE_CLUB_USER: resolve associations before changing global role' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sra_single_club_role_guard BEFORE UPDATE OF role ON "User"
FOR EACH ROW EXECUTE FUNCTION sra_single_club_role();
