-- SR Atalaiense v0.4.0: estrutura para gestão desportiva
-- Executar cada CREATE TABLE individualmente no SQL Editor PostgreSQL.
-- Não elimina nem modifica registos existentes.

CREATE TABLE IF NOT EXISTS "Athlete" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "Team" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL,
  "season" TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "TeamMembership" (
  "teamId" TEXT NOT NULL,
  "athleteId" TEXT NOT NULL,
  CONSTRAINT "TeamMembership_pkey" PRIMARY KEY ("teamId", "athleteId"),
  CONSTRAINT "TeamMembership_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "TeamMembership_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "CoachAssignment" (
  "teamId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  CONSTRAINT "CoachAssignment_pkey" PRIMARY KEY ("teamId", "userId"),
  CONSTRAINT "CoachAssignment_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "CoachAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Verificação (executar separadamente):
SELECT to_regclass('public."Athlete"') AS athlete,
       to_regclass('public."Team"') AS team,
       to_regclass('public."TeamMembership"') AS membership,
       to_regclass('public."CoachAssignment"') AS coach_assignment;
