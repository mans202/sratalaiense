CREATE TABLE "PaymentRule" (
  "athleteId" TEXT NOT NULL,
  "monthlyAmountCents" INTEGER NOT NULL,
  "siblingDiscountPercent" INTEGER NOT NULL DEFAULT 0,
  "dueDay" INTEGER NOT NULL DEFAULT 8,
  "isExempt" BOOLEAN NOT NULL DEFAULT false,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentRule_pkey" PRIMARY KEY ("athleteId"),
  CONSTRAINT "PaymentRule_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PaymentRule_monthlyAmountCents_check" CHECK ("monthlyAmountCents" >= 0),
  CONSTRAINT "PaymentRule_siblingDiscountPercent_check" CHECK ("siblingDiscountPercent" BETWEEN 0 AND 100),
  CONSTRAINT "PaymentRule_dueDay_check" CHECK ("dueDay" BETWEEN 1 AND 28)
);
ALTER TABLE "Payment" ADD COLUMN "billingPeriod" VARCHAR(7);
CREATE UNIQUE INDEX "Payment_athleteId_billingPeriod_key" ON "Payment"("athleteId","billingPeriod");
