CREATE TABLE "StaffPayment" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "recipientId" TEXT NOT NULL,
  "recordedById" TEXT NOT NULL,
  "description" VARCHAR(180) NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
  "period" VARCHAR(7),
  "paidAt" TIMESTAMP(3) NOT NULL,
  "reference" VARCHAR(120),
  "idempotencyKey" VARCHAR(100),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffPayment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StaffPayment_amount_positive" CHECK ("amountCents" > 0),
  CONSTRAINT "StaffPayment_period_format" CHECK ("period" IS NULL OR "period" ~ '^([0-9]{4})-(0[1-9]|1[0-2])
);

CREATE UNIQUE INDEX "StaffPayment_idempotencyKey_key" ON "StaffPayment"("idempotencyKey");
CREATE INDEX "StaffPayment_clubId_paidAt_idx" ON "StaffPayment"("clubId", "paidAt");
CREATE INDEX "StaffPayment_recipientId_period_idx" ON "StaffPayment"("recipientId", "period");

ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_recipientId_fkey"
  FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_recordedById_fkey"
  FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
)
);

CREATE UNIQUE INDEX "StaffPayment_idempotencyKey_key" ON "StaffPayment"("idempotencyKey");
CREATE INDEX "StaffPayment_clubId_paidAt_idx" ON "StaffPayment"("clubId", "paidAt");
CREATE INDEX "StaffPayment_recipientId_period_idx" ON "StaffPayment"("recipientId", "period");

ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_recipientId_fkey"
  FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StaffPayment"
  ADD CONSTRAINT "StaffPayment_recordedById_fkey"
  FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
