// Reviewed v0.20 additive migration: exact pending-set and preservation guard.
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { Client } = require('pg');
const migration = '20261209180000_team_game_formats_and_model_scope';
function prisma(args) {
  const r = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env: process.env, encoding: 'utf8', maxBuffer: 8*1024*1024 });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.status !== 0) { if (r.stderr) process.stderr.write(r.stderr); throw new Error('Prisma '+args.join(' ')+' failed'); }
}
async function counts(db, tables) {
  const rows=[];
  for (const table of tables) {
    const name='"'+table.replaceAll('"','""')+'"';
    rows.push([table,(await db.query('SELECT count(*)::text AS n FROM public.'+name)).rows[0].n]);
  }
  return JSON.stringify(rows);
}
async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  const sql=fs.readFileSync('prisma/migrations/'+migration+'/migration.sql','utf8');
  if (/^\s*(INSERT|UPDATE|DELETE|TRUNCATE|DROP)\b/im.test(sql)) throw new Error('v0.20 must remain additive and preserve existing data');
  const db=new Client({connectionString:process.env.DATABASE_URL,options:'-c lock_timeout=10000 -c statement_timeout=120000'});
  await db.connect();
  try {
    const ledger=(await db.query('SELECT migration_name,finished_at,rolled_back_at FROM public."_prisma_migrations"')).rows;
    if(ledger.some(x=>!x.finished_at&&!x.rolled_back_at)) throw new Error('Unfinished Prisma migration exists');
    const applied=new Set(ledger.filter(x=>x.finished_at&&!x.rolled_back_at).map(x=>x.migration_name));
    const dirs=fs.readdirSync('prisma/migrations',{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name).sort();
    const pending=dirs.filter(x=>!applied.has(x));
    if(pending.length>1||pending.some(x=>x!==migration)) throw new Error('Unexpected pending migration set: '+pending.join(', '));
    const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename")).rows.map(x=>x.tablename);
    const before=await counts(db,tables);
    const hash=createHash('sha256').update(sql).digest('hex');
    prisma(['validate']);
    if(pending.length) prisma(['migrate','deploy']);
    prisma(['migrate','status']);
    const teamCols=(await db.query("SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='Team' AND column_name='gameFormat'")).rows;
    if(teamCols.length!==1||teamCols[0].is_nullable!=='YES') throw new Error('Team.gameFormat is missing or not nullable');
    const checks=(await db.query("SELECT conname,convalidated FROM pg_constraint WHERE conname=ANY($1::text[])",[['Team_gameFormat_check','TacticalGameModel_teamId_clubId_fkey']])).rows;
    if(checks.length!==2||checks.some(x=>!x.convalidated)) throw new Error('Expected v0.20 constraints missing or unvalidated');
    const index=(await db.query("SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname='public' AND indexname='TacticalGameModel_teamId_isActive_updatedAt_idx'")).rows[0].n;
    if(index!==1) throw new Error('TacticalGameModel team index missing');
    const record=(await db.query('SELECT count(*)::int AS n FROM public."_prisma_migrations" WHERE migration_name=$1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL',[migration])).rows[0].n;
    if(record!==1) throw new Error('v0.20 migration not recorded exactly once');
    if(await counts(db,tables)!==before) throw new Error('Existing table row counts changed during additive migration');
    console.log('status=PASS');
    console.log('migration='+migration);
    console.log('migration_sha256='+hash);
    console.log('existing_table_counts_preserved=true');
    console.log('team_format_check_and_same_club_model_fk=verified');
  } finally { await db.end(); }
}
main().catch(e=>{console.error('v0.20 migration stopped: '+(e&&e.message?e.message:'unknown error'));console.error('Do not retry automatically; inspect the Prisma ledger and backup/rehearsal evidence.');process.exitCode=1;});
