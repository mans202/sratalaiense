// Controlled v0.39 migration: refuse unexpected pending migrations and verify preservation.
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

async function main() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const migration = '20261031130000_v039_sports_seasons_foundation';
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    if (ledger.some(r => !r.finished_at && !r.rolled_back_at)) throw new Error('Unfinished migration');
    const applied = new Set(ledger.filter(r => r.finished_at && !r.rolled_back_at).map(r => r.migration_name));
    const pending = readdirSync('prisma/migrations', { withFileTypes: true }).filter(e => e.isDirectory() && !applied.has(e.name)).map(e => e.name);
    if (pending.length !== 1 || pending[0] !== migration) throw new Error('Unexpected pending migrations');
    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows;
    async function snapshot() {
      const out = [];
      for (const { tablename } of tables) {
        const quoted = '"' + tablename.replaceAll('"', '""') + '"';
        const row = (await db.query("SELECT count(*)::text AS n, md5(coalesce(string_agg((to_jsonb(t)-'sportsSeasonId')::text, chr(10) ORDER BY (to_jsonb(t)-'sportsSeasonId')::text),'')) AS hash FROM public." + quoted + " t")).rows[0];
        out.push([tablename, row.n, row.hash]);
      }
      return JSON.stringify(out);
    }
    async function finance() {
      const out = [];
      for (const table of ['FinanceCharge', 'FinancePayment']) out.push((await db.query('SELECT "clubId",count(*)::text AS n,coalesce(sum("amountCents"),0)::text AS amount FROM "' + table + '" GROUP BY "clubId" ORDER BY "clubId"')).rows);
      return JSON.stringify(out);
    }
    const before = await snapshot(), beforeFinance = await finance();
    const sqlHash = createHash('sha256').update(readFileSync('prisma/migrations/' + migration + '/migration.sql')).digest('hex');
    console.log('Only reviewed v0.39 migration pending: PASS; SQL SHA256: ' + sqlHash);
    for (const args of [['validate'], ['migrate','deploy'], ['migrate','status']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error('Prisma migration operation failed');
      console.log('Prisma ' + args.join(' ') + ': successful');
    }
    if (await snapshot() !== before || await finance() !== beforeFinance) throw new Error('Data preservation mismatch');
    const constraints = (await db.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conname IN ('Team_sportsSeasonId_fkey','Team_sportsSeason_owner_check') AND convalidated")).rows[0].n;
    if (constraints !== 2) throw new Error('Missing validated constraints');
    const linked = (await db.query('SELECT count(*)::int AS n FROM "Team" WHERE "sportsSeasonId" IS NOT NULL')).rows[0].n;
    if (linked !== 0) throw new Error('Unexpected historical backfill');
    console.log('Production v0.39: all existing rows, historical seasons, per-club financial totals and validated constraints preserved: PASS');
  } finally { await db.end(); }
}
main().catch(() => { console.error('Production migration stopped; protected diagnostic suppressed. Check migration status before any retry.'); process.exitCode = 1; });
