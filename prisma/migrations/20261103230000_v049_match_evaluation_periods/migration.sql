ALTER TABLE "Match"
  ADD COLUMN "materialChecklist" JSONB,
  ADD COLUMN "collectiveReport" JSONB;

ALTER TABLE "Evaluation"
  ADD COLUMN "periodYear" INTEGER,
  ADD COLUMN "periodQuarter" INTEGER,
  ADD CONSTRAINT "Evaluation_period_year_range" CHECK ("periodYear" IS NULL OR "periodYear" BETWEEN 2000 AND 2100),
  ADD CONSTRAINT "Evaluation_period_quarter_range" CHECK ("periodQuarter" IS NULL OR "periodQuarter" BETWEEN 1 AND 4),
  ADD CONSTRAINT "Evaluation_period_pair" CHECK (("periodYear" IS NULL) = ("periodQuarter" IS NULL));

CREATE INDEX "Evaluation_period_idx" ON "Evaluation"("periodYear", "periodQuarter");
