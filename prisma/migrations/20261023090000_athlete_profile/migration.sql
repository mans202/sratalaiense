-- v0.11.0: Athlete profile fields. Apply only when ready to release.
ALTER TABLE "Athlete"
  ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "licenseNumber" VARCHAR(60),
  ADD COLUMN IF NOT EXISTS "biography" TEXT,
  ADD COLUMN IF NOT EXISTS "jerseyNumber" INTEGER,
  ADD COLUMN IF NOT EXISTS "photoDataUrl" TEXT;
