---
name: prisma-database
description: Use when changing Prisma models, relations, indexes, migrations, PostgreSQL queries, backfills, or database workflows in New Game.
---
# Prisma and PostgreSQL
1. Read current `prisma/schema.prisma`, migration history, relevant models, and database scripts before changing persistence.
2. Check whether the requirement can be implemented without a schema change; reuse existing models where appropriate.
3. Document data impact, nullability, defaults, uniqueness, indexes, foreign keys, deletion behavior, and rollback limitations.
4. Never rewrite or delete an applied production migration. Add a new, clearly named migration.
5. Prefer additive, backward-compatible expand/backfill/contract changes. Make backfills idempotent, bounded, and verifiable through aggregate counts.
6. Avoid cascading deletes for historical, financial, athlete, or evaluation records unless domain policy explicitly approves them.
7. Use transactions and appropriate isolation for multi-record invariants. Select only necessary personal-data fields.
8. Production contains real data. Never copy it into fixtures, logs, or local development datasets.
9. For production migration require read-only backup, isolated restore, rehearsal against exact immutable release SHA, data comparison, and protected production approval.
10. Never run production migration or write without explicit user authorization and verified gates. If no schema change, state that no migration is required.
