-- v0.9.0: adicionar contexto de equipa/época às avaliações existentes e futuras.
-- Executar APENAS após validação da release e antes de publicar código que dependa do campo.
-- Avaliações antigas mantêm teamId NULL: não atribuir época por suposição.
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "teamId" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP(3);
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "observation" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "strengths" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "improvements" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "position" TEXT;
ALTER TABLE "Evaluation" ADD COLUMN IF NOT EXISTS "technicalDirector" TEXT;
CREATE INDEX IF NOT EXISTS "Evaluation_teamId_idx" ON "Evaluation"("teamId");
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Evaluation_teamId_fkey') THEN
  ALTER TABLE "Evaluation" ADD CONSTRAINT "Evaluation_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
 END IF;
END $$;
