-- v0.72: separate official athlete name from everyday display name.
-- Additive migration. Preserve every existing name byte-for-byte before trimming is applied to new writes.
ALTER TABLE "Athlete" ADD COLUMN "fullName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Athlete" ADD COLUMN "displayName" TEXT;

UPDATE "Athlete" SET "fullName" = "name" WHERE "fullName" = '';

ALTER TABLE "Athlete"
  ADD CONSTRAINT "Athlete_displayName_length_check"
  CHECK ("displayName" IS NULL OR char_length(btrim("displayName")) BETWEEN 1 AND 120);

CREATE OR REPLACE FUNCTION "sync_athlete_name_fields"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW."fullName" := COALESCE(NULLIF(btrim(NEW."fullName"), ''), NULLIF(btrim(NEW."name"), ''));
    NEW."displayName" := NULLIF(btrim(NEW."displayName"), '');
    IF NEW."fullName" IS NULL OR char_length(NEW."fullName") NOT BETWEEN 2 AND 120 THEN
      RAISE EXCEPTION 'Athlete fullName must contain between 2 and 120 characters';
    END IF;
    IF NEW."displayName" IS NOT NULL AND char_length(NEW."displayName") NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Athlete displayName must contain between 1 and 120 characters';
    END IF;
    NEW."name" := COALESCE(NEW."displayName", NEW."fullName");
    RETURN NEW;
  END IF;

  -- New clients write fullName/displayName; the legacy name field follows the display name.
  IF NEW."fullName" IS DISTINCT FROM OLD."fullName"
     OR NEW."displayName" IS DISTINCT FROM OLD."displayName" THEN
    NEW."fullName" := btrim(NEW."fullName");
    NEW."displayName" := NULLIF(btrim(NEW."displayName"), '');
    IF char_length(NEW."fullName") NOT BETWEEN 2 AND 120 THEN
      RAISE EXCEPTION 'Athlete fullName must contain between 2 and 120 characters';
    END IF;
    IF NEW."displayName" IS NOT NULL AND char_length(NEW."displayName") NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Athlete displayName must contain between 1 and 120 characters';
    END IF;
    NEW."name" := COALESCE(NEW."displayName", NEW."fullName");
  ELSIF NEW."name" IS DISTINCT FROM OLD."name" THEN
    -- Compatibility for old clients that still update only Athlete.name.
    NEW."fullName" := btrim(NEW."name");
    NEW."displayName" := NULL;
    IF char_length(NEW."fullName") NOT BETWEEN 2 AND 120 THEN
      RAISE EXCEPTION 'Athlete name must contain between 2 and 120 characters';
    END IF;
    NEW."name" := NEW."fullName";
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Athlete_sync_name_fields"
BEFORE INSERT OR UPDATE OF "name", "fullName", "displayName" ON "Athlete"
FOR EACH ROW EXECUTE FUNCTION "sync_athlete_name_fields"();
