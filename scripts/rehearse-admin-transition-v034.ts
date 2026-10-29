/** Runner-only: refuses every database except the fixed disposable restore service. */
import { PrismaClient } from '@prisma/client';
import { SignJWT } from 'jose';
import { randomBytes, createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, openSync, closeSync } from 'node:fs';
import { join } from 'node:path';

const database = new URL(process.env.DATABASE_URL || 'postgresql://invalid');
function ensure(ok: unknown, code: string): asserts ok {
  if (!ok) throw new Error('VALIDATE_' + code);
}
ensure(database.hostname === 'restore' && database.port === '5432' &&
  database.pathname === '/restore_test' && database.username === 'restore_test',
  'ISOLATED_TARGET_REQUIRED');
ensure(!process.env.SOURCE_DATABASE_URL && !process.env.BACKUP_PASSPHRASE, 'SOURCE_SECRETS_MUST_BE_UNSET');
const selectedEmail = process.env.SRA_PRESERVE_ADMIN_EMAIL?.trim().toLowerCase();
ensure(selectedEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(selectedEmail), 'CONFIRMED_ADMIN_EMAIL_REQUIRED');
const prisma = new PrismaClient();
function requiredEnvironment(name: string): string {
  const value = process.env[name];
  ensure(value, 'PRIVATE_WORK_DIRECTORY_REQUIRED');
  return value;
}
const result = requiredEnvironment('SRA_REHEARSAL_RESULT');
const work = requiredEnvironment('SRA_REHEARSAL_WORK');
let app: ReturnType<typeof spawn> | undefined;
let logFd: number | undefined;
const pass = (text: string) => appendFileSync(result, text + ': PASS\n');
async function main() {
  const usersBefore = await prisma.user.findMany({ orderBy: { id: 'asc' } });
  const matchingUsers = usersBefore.filter(u => u.email.trim().toLowerCase() === selectedEmail);
  ensure(matchingUsers.length === 1, 'EXACTLY_ONE_CONFIRMED_EMAIL_REQUIRED');
  ensure(matchingUsers[0].isActive && matchingUsers[0].role === 'ADMIN', 'CONFIRMED_ACCOUNT_MUST_BE_ACTIVE_ADMIN');
  ensure(!usersBefore.some(u => u.isActive && u.role === 'SUPER_ADMIN'), 'EXISTING_GLOBAL_ADMIN_REQUIRES_REVIEW');
  const selected = matchingUsers[0];
  // Fix the immutable ID in memory; never log email, ID, password hashes or rows.
  const membershipsBefore = await prisma.clubMembership.findMany({ orderBy: [{ clubId: 'asc' }, { userId: 'asc' }] });
  const invoke = (confirmation: string) => spawnSync(process.execPath,
    ['--import', 'tsx', 'scripts/promote-super-admin-v034.ts'], {
      env: { ...process.env, SRA_PRESERVE_ADMIN_USER_ID: selected.id, SRA_CONFIRM_ADMIN_PROMOTION: confirmation },
      stdio: 'ignore', timeout: 60000,
    });
  ensure(invoke('deliberately-mismatched-confirmation').status !== 0, 'PROMOTION_CONFIRMATION_GUARD');
  ensure(JSON.stringify(await prisma.user.findMany({ orderBy: { id: 'asc' } })) === JSON.stringify(usersBefore),
    'REJECTED_PROMOTION_CHANGED_DATA');
  ensure(invoke(selected.id).status === 0, 'REVIEWED_PROMOTION_SCRIPT');
  ensure(invoke(selected.id).status === 0, 'IDEMPOTENT_PROMOTION_SCRIPT');
  const usersAfter = await prisma.user.findMany({ orderBy: { id: 'asc' } });
  const promoted = usersAfter.find(u => u.id === selected.id);
  ensure(promoted?.role === 'SUPER_ADMIN' && promoted.isActive, 'PRESERVED_ACCOUNT_PROMOTED');
  const normalized = usersAfter.map(u => u.id === selected.id ? { ...u, role: selected.role } : u);
  ensure(JSON.stringify(normalized) === JSON.stringify(usersBefore), 'ONLY_SELECTED_ROLE_MAY_CHANGE');
  ensure(JSON.stringify(await prisma.clubMembership.findMany({ orderBy: [{ clubId: 'asc' }, { userId: 'asc' }] })) ===
    JSON.stringify(membershipsBefore), 'MEMBERSHIPS_UNCHANGED');
  appendFileSync(result, 'Selected immutable User.id SHA256: ' +
    createHash('sha256').update(selected.id).digest('hex') + '\n');
  pass('Confirmed email resolved to one active ADMIN; immutable ID preserved');
  pass('Reviewed promotion script, confirmation guard and idempotence');
  pass('All user fields unchanged except selected role; memberships unchanged');

  const secret = randomBytes(48).toString('hex');
  logFd = openSync(join(work, 'next-private.log'), 'w', 0o600);
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3100'], {
    env: { ...process.env, AUTH_SECRET: secret, NODE_ENV: 'production',
      EMAIL_DELIVERY_ENABLED: 'false', PUBLISH_PUBLIC_BRANDING: 'false',
      APP_URL: 'http://127.0.0.1:3100', SRA_MULTICLUB_ENABLED: 'true' },
    stdio: ['ignore', logFd, logFd],
  });
  const base = 'http://127.0.0.1:3100';
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (app.exitCode !== null) break;
    try { const r = await fetch(base + '/api/auth/me'); if (r.status === 401) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  ensure(ready, 'LOCAL_APPLICATION_START');
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' })
    .setSubject(selected.id).setIssuedAt().setExpirationTime('10m')
    .sign(new TextEncoder().encode(secret));
  const cookie = 'sra_session=' + token;
  const request = (path: string, auth = cookie, options: RequestInit = {}) =>
    fetch(base + path, { ...options, redirect: 'manual',
      headers: { Cookie: auth, Origin: base, ...options.headers } });
  const paths = ['/api/auth/me', '/api/clubs', '/api/admin/users', '/api/dashboard',
    '/api/teams', '/api/evaluation-athletes', '/api/matches', '/api/training-performance',
    '/api/announcements', '/api/finance/athletes'];
  const athlete = await prisma.athlete.findFirst({ select: { id: true } });
  if (athlete) paths.push('/api/athlete-history?athleteId=' + encodeURIComponent(athlete.id),
    '/api/athletes/' + encodeURIComponent(athlete.id) + '/training-summary');
  const team = await prisma.team.findFirst({ select: { id: true } });
  if (team) paths.push('/api/match-stats?teamId=' + encodeURIComponent(team.id));
  const notice = await prisma.announcement.findFirst({ where: { deletedAt: null }, select: { id: true } });
  if (notice) paths.push('/api/announcements/' + encodeURIComponent(notice.id));
  for (let i = 0; i < paths.length; i++) {
    ensure((await request(paths[i])).status === 200, 'GLOBAL_HTTP_READ_' + i);
  }
  for (const path of ['/admin/clubes', '/admin/desporto', '/admin/utilizadores', '/treinos', '/meus-atletas', '/avisos']) {
    const response = await request(path);
    ensure(response.status === 200, 'GLOBAL_PAGE_STATUS');
    const html = await response.text();
    ensure(!/<h1[^>]*>Acesso reservado<\/h1>/.test(html), 'GLOBAL_PAGE_ACCESS');
  }
  pass('Promoted session global HTTP reads and administration pages');

  const target = usersAfter.find(u => u.isActive && u.role === 'GUARDIAN');
  ensure(target, 'ACTIVE_GUARDIAN_REQUIRED_FOR_IMPERSONATION_TEST');
  const assumed = await request('/api/auth/impersonate', cookie,
    { method: 'POST', body: new URLSearchParams({ userId: target.id }) });
  ensure(assumed.status === 303, 'GLOBAL_IMPERSONATION_START');
  const assumedCookie = assumed.headers.getSetCookie().find(value => value.startsWith('sra_session='))?.split(';')[0];
  ensure(assumedCookie, 'IMPERSONATION_SESSION_COOKIE');
  const assumedUser = await (await request('/api/auth/me', assumedCookie)).json();
  ensure(assumedUser.user?.id === target.id && assumedUser.user?.role === 'GUARDIAN', 'IMPERSONATION_IDENTITY');
  ensure((await request('/api/clubs', assumedCookie)).status === 403, 'IMPERSONATION_GLOBAL_ACCESS_DENIED');
  const stopped = await request('/api/auth/stop-impersonation', assumedCookie, { method: 'POST' });
  ensure(stopped.status === 303, 'IMPERSONATION_RETURN');
  const restoredCookie = stopped.headers.getSetCookie().find(value => value.startsWith('sra_session='))?.split(';')[0];
  ensure(restoredCookie, 'RESTORED_SESSION_COOKIE');
  const restoredUser = await (await request('/api/auth/me', restoredCookie)).json();
  ensure(restoredUser.user?.id === selected.id && restoredUser.user?.role === 'SUPER_ADMIN', 'RESTORED_GLOBAL_IDENTITY');
  ensure(JSON.stringify(await prisma.user.findMany({ orderBy: { id: 'asc' } })) === JSON.stringify(usersAfter), 'HTTP_TEST_CHANGED_USERS');
  pass('Impersonation constrained to target and return to preserved global account');
}
main().catch(error => {
  const code = error instanceof Error && /^VALIDATE_[A-Z0-9_]+$/.test(error.message) ? error.message : 'VALIDATE_UNEXPECTED_FAILURE';
  console.error(code); process.exitCode = 1;
}).finally(async () => {
  if (app && app.exitCode === null) {
    app.kill('SIGTERM');
    await new Promise<void>(resolve => {
      app!.once('exit', () => resolve());
      setTimeout(() => { app!.kill('SIGKILL'); resolve(); }, 5000).unref();
    });
  }
  if (logFd !== undefined) closeSync(logFd);
  await prisma.$disconnect();
});
