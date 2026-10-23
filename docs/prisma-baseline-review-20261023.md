# Baseline review — 2026-10-23

Generated GitHub Actions artifact: `prisma-baseline-sql-review.zip` / `migration.sql`.

**Important correction:** There are **14** application tables, not 15. The table-name screenshot enumerates 14, and the generated baseline has 14 `CREATE TABLE` statements. `_prisma_migrations` is absent.

## Reviewed
- Prisma SQL contains 14 CREATE TABLE and 5 CREATE TYPE statements.
- `Match`, `MatchPlayerStat`, `Athlete.isActive` columns, keys and indexes are present in production based on read-only SQL screenshots.
- Production contains `EvaluationScore_score_check`, an extra check constraint not represented by Prisma migration SQL.
- Production index list matches the named Prisma indexes in the generated artifact.

## Before marking the baseline applied
1. Commit the **exact** generated `migration.sql` under `prisma/migrations/20261023_baseline/migration.sql` after full review. Do not use an empty migration.
2. Verify every production column, enum label, default, constraint definition (including ON DELETE behavior) against the generated SQL. The screenshots so far are not a full drift audit.
3. Preserve the production-only `EvaluationScore_score_check` constraint; consider a separate, documented custom migration so future environments have the same check.
4. Restore the user-confirmed backup in a non-production environment and test baseline on an **empty** database.
5. After confirming no drift, register baseline via `prisma migrate resolve --applied 20261023_baseline` under controlled approval. This updates Prisma migration history and **must not** execute baseline DDL on the populated production database.
6. Only after that, use `prisma migrate deploy` for subsequent reviewed incremental migrations.

**Do not execute production-db-migrate workflow yet.**
