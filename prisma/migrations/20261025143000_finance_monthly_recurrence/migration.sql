-- Additive monthly recurrence migration. Existing charges and payments remain unchanged.
ALTER TYPE "FinanceChargeStatus" ADD VALUE IF NOT EXISTS 'PENDING';
CREATE TABLE "FinanceRecurrence" (
  "id" TEXT NOT NULL,
  "athleteId" TEXT NOT NULL,
  "description" VARCHAR(180) NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
  "season" VARCHAR(30) NOT NULL,
  "startsOn" DATE NOT NULL,
  "endsOn" DATE NOT NULL,
  "dueDay" INTEGER NOT NULL DEFAULT 8,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FinanceRecurrence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FinanceRecurrence_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "FinanceRecurrence_dueDay_check" CHECK ("dueDay" BETWEEN 1 AND 28),
  CONSTRAINT "FinanceRecurrence_amount_check" CHECK ("amountCents" > 0),
  CONSTRAINT "FinanceRecurrence_dates_check" CHECK ("endsOn" >= "startsOn")
);
ALTER TABLE "FinanceCharge" ADD COLUMN "recurrenceId" TEXT;
ALTER TABLE "FinanceCharge" ADD CONSTRAINT "FinanceCharge_recurrenceId_fkey"
 FOREIGN KEY ("recurrenceId") REFERENCES "FinanceRecurrence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "FinanceRecurrence_athleteId_startsOn_endsOn_idx" ON "FinanceRecurrence"("athleteId", "startsOn", "endsOn");
CREATE UNIQUE INDEX "FinanceCharge_recurrenceId_period_key" ON "FinanceCharge"("recurrenceId", "period");
