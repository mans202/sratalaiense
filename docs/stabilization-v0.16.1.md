# v0.16.1 — relatório de estabilização (23/10/2026)

## Verificações automáticas
GitHub Actions: https://github.com/mans202/sratalaiense/actions/runs/39950403965
- npm install (sem lockfile): OK
- prisma validate: OK
- prisma generate: OK
- npm test: OK
- tsc --noEmit: OK
- next build: OK

## Auditoria de schema (somente leitura)
Instância Prisma Postgres ligada: `prisma-postgres-pink-lighthouse`.
Comparação entre introspeção live e `prisma/schema.prisma` na main:
- A tabela `User` não contém a coluna `isActive` (migração `20261023105000_access_activation`).
- A tabela `Athlete` não contém a coluna `isActive` (mesma migração).
- Tabelas `Match` e `MatchPlayerStat` ausentes (migração `20261023095000_matches_results`).
- A tabela `_prisma_migrations` está ausente: não existe histórico Prisma Migrate registado nesta base de dados.
- `TrainingSession` e `TrainingAttendance` contêm as colunas de volume e participação.
**Conclusão:** o build passa, mas esta base de dados não está alinhada com o schema da aplicação. Não executar deploy ou migrações cegamente.

## Ações antes de merge/deploy
1. Confirmar que a base Prisma analisada é exatamente a base apontada pelo `DATABASE_URL` de produção Vercel (sem expor credenciais).
2. Criar/verificar backup e plano de rollback.
3. Aplicar cuidadosamente as migrações em falta, uma instrução por execução quando a consola não suporta múltiplas instruções, e reconciliar o histórico de migrações com Prisma Migrate (não criar histórico fictício).
4. Repetir introspeção, testes funcionais autenticados para cada papel e smoke tests em staging.
5. Rever e introduzir `package-lock.json` para instalações reproduzíveis.
6. Só depois aprovar merge e deployment de produção.

## Limitações
- Os testes automáticos não substituem testes end-to-end com utilizadores reais.
- Não foram efetuadas alterações na base de dados.
- Não houve merge nem deployment.
