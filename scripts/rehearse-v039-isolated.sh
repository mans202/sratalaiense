#!/usr/bin/env bash
# The only target this script accepts is the fixed disposable restore service.
set -euo pipefail
umask 077
export PGHOST=restore PGPORT=5432 PGUSER=restore_test PGPASSWORD=isolated_runner_only PGDATABASE=restore_test
export PGOPTIONS="-c lock_timeout=10000 -c statement_timeout=120000"
unset SOURCE_DATABASE_URL BACKUP_PASSPHRASE DATABASE_URL
work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT
test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT to_regclass('public.\"SportsSeason\"') IS NULL")" = t
test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated")" = 0
psql -XAt -v ON_ERROR_STOP=1 -c "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename" > "$work_dir/tables"
snapshot() {
  while IFS= read -r table_name; do
    escaped="${table_name//\"/\"\"}"
    printf '%s|' "$table_name"
    # Sort complete existing rows and ignore only the new nullable relation.
    psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*), md5(coalesce(string_agg((to_jsonb(t)-'sportsSeasonId')::text, chr(10) ORDER BY (to_jsonb(t)-'sportsSeasonId')::text),'')) FROM public.\"$escaped\" t"
  done < "$work_dir/tables"
}
finance_snapshot() {
  psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId", count(*), coalesce(sum("amountCents"),0) FROM "FinanceCharge" GROUP BY "clubId" ORDER BY "clubId"'
  psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId", count(*), coalesce(sum("amountCents"),0) FROM "FinancePayment" GROUP BY "clubId" ORDER BY "clubId"'
}
referential_check() {
  psql -X -v ON_ERROR_STOP=1 <<'SQL'
DO $check$
DECLARE fk record; nonnulls text; equalities text; nulls text; orphans bigint;
BEGIN
  FOR fk IN SELECT c.* FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE c.contype='f' AND n.nspname='public'
  LOOP
    SELECT string_agg(format('c.%I IS NOT NULL',a.attname),' AND ' ORDER BY k.ord),
           string_agg(format('c.%I = p.%I',a.attname,b.attname),' AND ' ORDER BY k.ord),
           string_agg(format('c.%I IS NULL',a.attname),' AND ' ORDER BY k.ord)
    INTO nonnulls,equalities,nulls
    FROM unnest(fk.conkey,fk.confkey) WITH ORDINALITY k(child,parent,ord)
    JOIN pg_attribute a ON a.attrelid=fk.conrelid AND a.attnum=k.child
    JOIN pg_attribute b ON b.attrelid=fk.confrelid AND b.attnum=k.parent;
    EXECUTE format('SELECT count(*) FROM %s c WHERE (%s) AND NOT EXISTS (SELECT 1 FROM %s p WHERE %s)',fk.conrelid::regclass,nonnulls,fk.confrelid::regclass,equalities) INTO orphans;
    IF orphans <> 0 THEN RAISE EXCEPTION 'Foreign-key integrity failure'; END IF;
    IF fk.confmatchtype='f' THEN
      EXECUTE format('SELECT count(*) FROM %s c WHERE NOT (%s) AND NOT (%s)',fk.conrelid::regclass,nonnulls,nulls) INTO orphans;
      IF orphans <> 0 THEN RAISE EXCEPTION 'MATCH FULL integrity failure'; END IF;
    END IF;
  END LOOP;
END $check$;
SQL
}

referential_check >/dev/null
snapshot > "$work_dir/before"
finance_snapshot > "$work_dir/finance-before"
psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId", season, count(*) FROM "Team" GROUP BY "clubId", season ORDER BY "clubId", season' > "$work_dir/history-before"
migration=prisma/migrations/20261031130000_v039_sports_seasons_foundation/migration.sql
DATABASE_URL="postgresql://restore_test:isolated_runner_only@restore:5432/restore_test" node scripts/migrate-reviewed.cjs
snapshot > "$work_dir/after"
finance_snapshot > "$work_dir/finance-after"
psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT "clubId", season, count(*) FROM "Team" GROUP BY "clubId", season ORDER BY "clubId", season' > "$work_dir/history-after"
cmp "$work_dir/before" "$work_dir/after"
cmp "$work_dir/finance-before" "$work_dir/finance-after"
cmp "$work_dir/history-before" "$work_dir/history-after"
referential_check >/dev/null
test "$(psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM "Team" WHERE "sportsSeasonId" IS NOT NULL')" = 0
test "$(psql -XAt -v ON_ERROR_STOP=1 -c 'SELECT count(*) FROM "SportsSeason"')" = 0
test "$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT count(*) FROM pg_constraint WHERE conname IN ('Team_sportsSeasonId_fkey','Team_sportsSeason_owner_check') AND convalidated")" = 2
mkdir -p backup
{
  printf 'Reviewed release SHA: %s\nRun: %s\n' "$GITHUB_SHA" "$GITHUB_RUN_ID"
  sha256sum "$migration"
  printf 'PostgreSQL 17 isolated restore and v0.39 migration: PASS\nAll pre-existing table counts and row fingerprints: PASS\nHistorical seasons and teams per club: PASS\nFinance counts and sums per club: PASS\nAll foreign keys and validated constraints: PASS\nNo historical backfill or data rewriting: PASS\n'
} > backup/V039_REHEARSAL_VERIFIED.txt
