# Production database migrations

This workflow is intentionally **manual** and does not run on pushes or deployments.

## One-time GitHub setup

1. In repository Settings → Environments, create `production-db`. Require reviewer approval and restrict deployment branches to `main`.
2. In the `production-db` environment secrets, configure `PRODUCTION_DATABASE_URL` with the **production Prisma Postgres** connection string. Never commit or paste it into an issue or log.
3. Confirm a restorable backup or snapshot and record its reference.
4. Audit existing SQL changes against `prisma/schema.prisma`. The database has had manual SQL changes and may not have a reconciled `_prisma_migrations` history. Create and review migration files under `prisma/migrations` before running the workflow. `prisma migrate deploy` **does not generate** migrations or repair drift.
5. Run the workflow from `main`, supply the backup reference and type `APPLY_PRODUCTION_MIGRATIONS`. Approve the GitHub environment gate. The workflow checks migration status, applies committed migrations, and checks status again.

Do not configure this as an automatic Vercel build step: database writes should not be triggered by previews, redeployments, or failed builds.

**Estado atual (7 de dezembro de 2026):** a missão v1.0 não introduziu alterações ao schema nem migrações novas. A produção permanece na v0.74. Não executar este workflow para uma release apenas de código. O backup diário #47831920608 teve sucesso e foi restaurado em ambiente isolado. Qualquer migração futura exige finding comprovado, ensaio isolado, backup protegido e aprovação do Environment `production-db`.
