-- v0.34 additive migration. No destructive operations or role conversions.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'CLUB_MANAGER';
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "primaryColor" VARCHAR(7) NOT NULL DEFAULT '#165DAD';
ALTER TABLE "Club" ADD COLUMN IF NOT EXISTS "secondaryColor" VARCHAR(7) NOT NULL DEFAULT '#F5B301';
-- Promote the existing administrator only in a separate, audited transaction
-- after selecting and confirming its immutable User.id. Never promote all ADMINs.
