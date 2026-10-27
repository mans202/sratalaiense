-- Additive migration: preserve all existing club records and relationships.
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "address" VARCHAR(250);
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "email" VARCHAR(160);
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "phone" VARCHAR(50);
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "website" VARCHAR(250);
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
