-- Executar uma instrução de cada vez no editor SQL.
CREATE TABLE IF NOT EXISTS "Evaluation" (
 "id" TEXT PRIMARY KEY,
 "athleteId" TEXT NOT NULL REFERENCES "Athlete"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "authorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "status" "EvaluationStatus" NOT NULL DEFAULT 'DRAFT',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "EvaluationScore" (
 "evaluationId" TEXT NOT NULL REFERENCES "Evaluation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "criterion" TEXT NOT NULL,
 "score" INTEGER NOT NULL CHECK ("score" BETWEEN 1 AND 5),
 CONSTRAINT "EvaluationScore_pkey" PRIMARY KEY ("evaluationId", "criterion")
);

SELECT to_regclass('public."Evaluation"') AS evaluation, to_regclass('public."EvaluationScore"') AS score;
