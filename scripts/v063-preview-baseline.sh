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
const prisma = new PrismaClient();
try {
  const rows = await prisma.$queryRawUnsafe("SELECT system_identifier::text AS system_identifier FROM pg_control_system()");
  const id = rows[0]?.system_identifier;
  if (!id || id === "7698338815555760159") {
    throw new Error("Refusing to baseline a missing or production database identity.");
  }
  console.log("Isolated Preview PostgreSQL identity verified.");
} finally {
  await prisma.$disconnect();
}
JS

# This Preview database was provisioned from the v0.62 isolated QA snapshot.
# Establish its existing v0.62 schema as the migration baseline without DDL,
# then apply only the reviewed v0.63 migration through Prisma Migrate.
for migration_dir in prisma/migrations/*; do
  migration="${migration_dir##*/}"
  if [[ "$migration" == "20261204120000_v063_activity_email_delivery" ]]; then
    continue
  fi
  npx prisma migrate resolve --applied "$migration"
done

npx prisma migrate deploy
npx prisma migrate status
