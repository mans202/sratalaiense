# Histórico — recuperação de schema drift PostgreSQL (2026)

Este documento regista um incidente histórico de schema drift (P2021/P2022) observado em versões anteriores. Não representa uma confirmação de que o problema continua presente na produção atual.

## Before any production write

1. Identify the PostgreSQL provider and confirm that `DATABASE_URL` points to the intended production database. Never print its value in CI logs.
2. Take a provider-native, restorable backup or snapshot. Record the snapshot ID and verify the restore procedure.
3. From a trusted environment with Prisma CLI and read-only database access, inspect the current schema and data. Review `npx prisma migrate status` and `npx prisma db pull --print` against `prisma/schema.prisma`. Do not overwrite the repository schema.
4. Generate a **reviewable SQL diff**, not an automatic production push: `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script > /tmp/sra-schema-diff.sql`.
5. Review all statements for drops, renames, type conversions, defaults, foreign keys, indexes and existing records. Do not apply if destructive operations or unexpected schema changes appear.
6. Test the reviewed SQL against a restored copy of the production database; run the automated tests and smoke-test authentication, /treinos, /jogos, /dashboard and athlete administration.
7. Only then apply the approved migration during a maintenance window using the provider's recommended migration workflow. Recheck Prisma drift and the Vercel runtime errors.

**Do not run `prisma db push --accept-data-loss` or blindly execute a generated diff against production.** Em 7 de dezembro de 2026, o backup diário #47831920608 foi concluído com cifragem AES-256 e restauro isolado verificado. Esta evidência não substitui uma reconciliação atual do schema nem autoriza qualquer mutação em produção. Este runbook continua sem executar alterações à base de dados.
