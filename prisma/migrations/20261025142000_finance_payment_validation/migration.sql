-- Additive migration: existing recorded payments remain confirmed; never alter existing amounts.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ADMINISTRATIVE';
CREATE TYPE "FinancePaymentValidationStatus" AS ENUM ('CONFIRMED', 'PENDING', 'REJECTED');
ALTER TABLE "FinancePayment"
  ADD COLUMN "validationStatus" "FinancePaymentValidationStatus" NOT NULL DEFAULT 'CONFIRMED',
  ADD COLUMN "submittedById" TEXT,
  ADD COLUMN "validatedById" TEXT,
  ADD COLUMN "validatedAt" TIMESTAMP(3),
  ADD COLUMN "rejectionReason" VARCHAR(500);
ALTER TABLE "FinancePayment" ADD CONSTRAINT "FinancePayment_submittedById_fkey"
  FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinancePayment" ADD CONSTRAINT "FinancePayment_validatedById_fkey"
  FOREIGN KEY ("validatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "FinancePayment_validationStatus_createdAt_idx" ON "FinancePayment"("validationStatus", "createdAt");
