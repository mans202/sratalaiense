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

CREATE TABLE "EquipmentDelivery" (
  "id" TEXT NOT NULL,
  "clubId" TEXT NOT NULL,
  "athleteId" TEXT NOT NULL,
  "recordedById" TEXT NOT NULL,
  "itemName" VARCHAR(120) NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "season" VARCHAR(30),
  "deliveredAt" TIMESTAMP(3) NOT NULL,
  "returnedAt" TIMESTAMP(3),
  "notes" VARCHAR(500),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EquipmentDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EquipmentDelivery_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "EquipmentDelivery_return_date" CHECK ("returnedAt" IS NULL OR "returnedAt" >= "deliveredAt")
);

CREATE INDEX "EquipmentDelivery_clubId_deliveredAt_idx" ON "EquipmentDelivery"("clubId", "deliveredAt");
CREATE INDEX "EquipmentDelivery_athleteId_deliveredAt_idx" ON "EquipmentDelivery"("athleteId", "deliveredAt");

ALTER TABLE "EquipmentDelivery"
  ADD CONSTRAINT "EquipmentDelivery_clubId_fkey"
  FOREIGN KEY ("clubId") REFERENCES "Club"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EquipmentDelivery"
  ADD CONSTRAINT "EquipmentDelivery_athleteId_fkey"
  FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EquipmentDelivery"
  ADD CONSTRAINT "EquipmentDelivery_recordedById_fkey"
  FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
