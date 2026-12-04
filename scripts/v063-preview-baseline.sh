#!/usr/bin/env bash
set -euo pipefail

# One-time baseline for the dedicated v0.63 Preview database only.
# Never run this script against Production.
if [[ "${VERCEL_ENV:-}" != "preview" || "${VERCEL_GIT_COMMIT_REF:-}" != "feat/v063-activity-email-delivery" ]]; then
  echo "Refusing to baseline outside the v0.63 Preview deployment."
  exit 1
fi
if [[ "${EMAIL_DELIVERY_ENABLED:-}" != "false" || "${ACTIVITY_EMAIL_DELIVERY_ENABLED:-}" != "false" ]]; then
  echo "Refusing to baseline unless both Preview email guards are false."
  exit 1
fi

# Prove this is not the pinned production PostgreSQL cluster before any migration action.
node --input-type=module <<'JS'
import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";
const prisma = new PrismaClient();
try {
  const identity = await prisma.$queryRawUnsafe("SELECT system_identifier::text AS system_identifier FROM pg_control_system()");
  const id = identity[0]?.system_identifier;
  if (!id || id === "7698338815555760159") {
    throw new Error("Refusing to baseline a missing or production database identity.");
  }
  const tables = await prisma.$queryRawUnsafe("SELECT to_regclass('public.\"ActivityNotification\"')::text AS activity_table, to_regclass('public.\"_prisma_migrations\"')::text AS migrations_table");
  if (!tables[0]?.activity_table) {
    throw new Error("Refusing to baseline a database without the v0.62 ActivityNotification table.");
  }
  let applied = [];
  if (tables[0].migrations_table) {
    applied = await prisma.$queryRawUnsafe('SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL');
  }
  writeFileSync("/tmp/v063-preview-applied-migrations", applied.map(row => row.migration_name).join("\n"));
  console.log("Isolated Preview PostgreSQL identity and v0.62 schema verified.");
} finally {
  await prisma.$disconnect();
}
JS

# Establish the existing v0.62 schema as a migration baseline without DDL,
# then apply only the reviewed v0.63 migration through Prisma Migrate.
for migration_dir in prisma/migrations/*/; do
  migration="${migration_dir%/}"
  migration="${migration##*/}"
  if [[ "$migration" == "20261204120000_v063_activity_email_delivery" ]]; then
    continue
  fi
  if ! grep -Fxq "$migration" /tmp/v063-preview-applied-migrations; then
    npx prisma migrate resolve --applied "$migration"
  fi
done

npx prisma migrate deploy
npx prisma migrate status
