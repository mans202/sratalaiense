-- Apply ONLY to existing production after backup verification, before registering the initial baseline.
-- No tables or rows are dropped.
-- The Evaluation_teamId_idx index already exists and is now represented in schema.prisma.
BEGIN;
ALTER TABLE public."LoginThrottle" ALTER COLUMN "updatedAt" DROP DEFAULT;
ALTER TABLE public."PasswordResetToken" DROP CONSTRAINT "PasswordResetToken_userId_fkey";
ALTER TABLE public."PasswordResetToken"
  ADD CONSTRAINT "PasswordResetToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES public."User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
