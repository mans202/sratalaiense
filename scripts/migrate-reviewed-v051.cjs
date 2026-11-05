// Controlled v0.51 migration: add nullable JSON fields and prove existing records are preserved.
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { Client } = require('pg');

const migrations = ['20261105090000_v051_visual_training_plans'];
const previousMigration = '20261104213000_v050_documents_registration';

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Database target missing');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    const ledger = (await db.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"')).rows;
    if (ledger.some(row => !row.finished_at && !row.rolled_back_at)) throw new Error('Unfinished migration');
    const applied = new Set(ledger.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    if (!applied.has(previousMigration) || migrations.some(name => applied.has(name))) throw new Error('Unexpected migration baseline');
    const pending = readdirSync('prisma/migrations', { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !applied.has(entry.name)).map(entry => entry.name).sort();
    if (JSON.stringify(pending) !== JSON.stringify([...migrations].sort())) throw new Error('Unexpected pending migrations');

    const tables = (await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows;
    async function snapshot() {
      const out = [];
      for (const { tablename } of tables) {
        const quoted = '"' + tablename.replaceAll('"', '""') + '"';
        const expr = tablename === 'TrainingSession' ? "to_jsonb(t) - 'exercisePlan'" :
          tablename === 'Exercise' ? "to_jsonb(t) - 'details'" : 'to_jsonb(t)';
        const row = (await db.query(
          "SELECT count(*)::text AS n, md5(coalesce(string_agg((" + expr + ")::text, chr(10) ORDER BY (" + expr + ")::text),'')) AS hash FROM public." + quoted + " t",
        )).rows[0];
        out.push([tablename, row.n, row.hash]);
      }
      return JSON.stringify(out);
    }
    const before = await snapshot();
    const digest = createHash('sha256').update(readFileSync('prisma/migrations/' + migrations[0] + '/migration.sql')).digest('hex');
    console.log('Only reviewed v0.51 migration pending; SQL SHA256: ' + digest);

    for (const args of [['validate'], ['migrate', 'deploy'], ['migrate', 'status']]) {
      const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8' });
      if (result.status !== 0) throw new Error('Prisma migration operation failed');
      console.log('Prisma ' + args.join(' ') + ': successful');
    }
    if (await snapshot() !== before) throw new Error('Historical row preservation mismatch');

    const expected = [
      ['TrainingSession', 'exercisePlan'],
      ['Exercise', 'details'],
    ];
    for (const [table, column] of expected) {
      const result = await db.query(
        'SELECT data_type, udt_name, is_nullable FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 AND column_name=$3',
        ['public', table, column],
      );
      if (result.rowCount !== 1 || result.rows[0].udt_name !== 'jsonb' || result.rows[0].is_nullable !== 'YES') {
        throw new Error('Expected nullable JSONB column missing: ' + table + '.' + column);
      }
    }
    console.log('v0.51 visual training plans: existing row hashes preserved; both nullable JSONB columns verified');
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('v0.51 migration stopped; protected diagnostic suppressed. Check migration status before any retry.');
  process.exitCode = 1;
});
