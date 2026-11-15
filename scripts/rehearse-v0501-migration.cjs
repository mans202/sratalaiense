// v0.50.1 isolated production-copy rehearsal. Never accepts a production write URL.
const { spawnSync } = require('node:child_process');
const { readdirSync } = require('node:fs');
const { Client } = require('pg');
const migration = '20261114153000_v0501_evaluation_club_backfill';
const previous = '20261105090000_v051_visual_training_plans';

async function main() {
  const url = process.env.DATABASE_URL || '';
  if (!url) throw new Error('Isolated DATABASE_URL is required');
  const parsed = new URL(url);
  if (!['restore', 'localhost', '127.0.0.1'].includes(parsed.hostname)) throw new Error('Refusing non-isolated database host');
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    if (ledger.some(x => !x.finished_at && !x.rolled_back_at)) throw new Error('Unfinished migration exists');
    const applied = new Set(ledger.filter(x => x.finished_at && !x.rolled_back_at).map(x => x.migration_name));
    if (!applied.has(previous) || applied.has(migration)) throw new Error('Unexpected migration baseline');
    const pending = readdirSync('prisma/migrations', {withFileTypes:true}).filter(x=>x.isDirectory()&&!applied.has(x.name)).map(x=>x.name).sort();
    if (JSON.stringify(pending) !== JSON.stringify([migration])) throw new Error('Unexpected pending migration set');

    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows.map(x=>x.tablename);
    const quote = x => '"'+x.replaceAll('"','""')+'"';
    async function hashTable(table, evaluation=false) {
      const expr = evaluation ? "to_jsonb(t) - 'clubId'" : 'to_jsonb(t)';
      const q = 'SELECT count(*)::text n, md5(coalesce(string_agg(row_json, chr(10) ORDER BY row_json),\'\')) h FROM (SELECT (' + expr + ')::text row_json FROM public.'+quote(table)+' t) s';
      return (await db.query(q)).rows[0];
    }
    const before = {};
    for (const table of tables) before[table] = await hashTable(table, table === 'Evaluation');
    const eligible = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e
      JOIN "Athlete" a ON a."id"=e."athleteId"
      JOIN "Team" t ON t."id"=e."teamId"
      WHERE e."clubId" IS NULL AND a."clubId" IS NOT NULL AND t."clubId"=a."clubId"
    `)).rows[0].n);
    const noTeamEligible = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e
      JOIN "Athlete" a ON a."id"=e."athleteId"
      WHERE e."teamId" IS NULL AND e."clubId" IS NULL AND a."clubId" IS NOT NULL
    `)).rows[0].n);
    const alreadyAssigned = Number((await db.query('SELECT count(*)::int n FROM "Evaluation" WHERE "clubId" IS NOT NULL')).rows[0].n);
    const migrationSql = spawnSync(process.execPath, ['node_modules/prisma/build/index.js','migrate','deploy'], {env:process.env,encoding:'utf8'});
    if (migrationSql.status !== 0) throw new Error('Prisma migrate deploy failed; inspect job logs');
    const remaining = Number((await db.query('SELECT count(*)::int n FROM "Evaluation" e JOIN "Athlete" a ON a."id"=e."athleteId" WHERE e."clubId" IS NULL AND a."clubId" IS NOT NULL AND (e."teamId" IS NULL OR EXISTS (SELECT 1 FROM "Team" t WHERE t."id"=e."teamId" AND t."clubId"=a."clubId"))')).rows[0].n);
    if (remaining !== 0) throw new Error('Eligible evaluations remain without clubId');
    const afterAssigned = Number((await db.query('SELECT count(*)::int n FROM "Evaluation" WHERE "clubId" IS NOT NULL')).rows[0].n);
    if (afterAssigned !== alreadyAssigned + eligible + noTeamEligible) throw new Error('Evaluation tenant backfill count mismatch');
    const invalid = Number((await db.query(`
      SELECT count(*)::int n FROM "Evaluation" e
      JOIN "Athlete" a ON a."id"=e."athleteId"
      WHERE e."clubId" IS NOT NULL AND (a."clubId" IS NULL OR e."clubId" <> a."clubId")
    `)).rows[0].n);
    if (invalid !== 0) throw new Error('Evaluation club differs from athlete club');
    for (const table of tables) {
      const after = await hashTable(table, table === 'Evaluation');
      if (after.n !== before[table].n || after.h !== before[table].h) throw new Error('Unexpected data mutation outside Evaluation.clubId: '+table);
    }
    console.log(JSON.stringify({migration, eligibleTeamRows:eligible, eligibleNoTeamRows:noTeamEligible, alreadyAssigned, afterAssigned, ambiguousOrInconsistentLeftUnassigned:'PASS', allOtherColumnsAndTablesPreserved:'PASS', invalidTenantLinks:invalid}, null, 2));
  } finally { await db.end(); }
}
main().catch(err=>{console.error('v0.50.1 isolated rehearsal failed:',err.message);process.exitCode=1;});
