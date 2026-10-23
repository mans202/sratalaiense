CREATE TYPE "PaymentStatus" AS ENUM ('PENDING','UNDER_REVIEW','PAID','OVERDUE','EXEMPT');
CREATE TABLE "PaymentSettings" ("id" TEXT NOT NULL DEFAULT 'club',"iban" VARCHAR(34) NOT NULL,"beneficiary" VARCHAR(160) NOT NULL,"paymentInstructions" TEXT,"reminderDays" INTEGER NOT NULL DEFAULT 5,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "PaymentSettings_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Payment" ("id" TEXT NOT NULL,"athleteId" TEXT NOT NULL,"label" VARCHAR(140) NOT NULL,"amountCents" INTEGER NOT NULL,"dueDate" TIMESTAMP(3) NOT NULL,"status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',"notes" TEXT,"receiptName" VARCHAR(180),"receiptMime" VARCHAR(60),"receiptBytes" BYTEA,"submittedAt" TIMESTAMP(3),"submittedById" TEXT,"reviewedAt" TIMESTAMP(3),"reviewedById" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "Payment_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Payment_athleteId_dueDate_idx" ON "Payment"("athleteId","dueDate");
CREATE INDEX "Payment_status_dueDate_idx" ON "Payment"("status","dueDate");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
