-- Additive v0.25 reconciliation audit. No changes to existing finance rows.
CREATE TABLE "FinanceReconciliationEvent" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "bankReference" VARCHAR(120) NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "action" VARCHAR(30) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FinanceReconciliationEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FinanceReconciliationEvent_paymentId_createdAt_idx" ON "FinanceReconciliationEvent"("paymentId", "createdAt");
CREATE INDEX "FinanceReconciliationEvent_actorId_createdAt_idx" ON "FinanceReconciliationEvent"("actorId", "createdAt");
CREATE INDEX "FinanceReconciliationEvent_bankReference_idx" ON "FinanceReconciliationEvent"("bankReference");
ALTER TABLE "FinanceReconciliationEvent" ADD CONSTRAINT "FinanceReconciliationEvent_paymentId_fkey"
  FOREIGN KEY ("paymentId") REFERENCES "FinancePayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinanceReconciliationEvent" ADD CONSTRAINT "FinanceReconciliationEvent_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Prevent UPDATE and DELETE on recorded events (application DB role must not own/bypass this trigger).
CREATE FUNCTION finance_reconciliation_audit_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Finance reconciliation audit is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "FinanceReconciliationEvent_immutable"
BEFORE UPDATE OR DELETE ON "FinanceReconciliationEvent"
FOR EACH ROW EXECUTE FUNCTION finance_reconciliation_audit_immutable();
