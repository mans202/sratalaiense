import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
import { resolveClubMembership, sameClub, canManageClubFinance } from '../../lib/tenant-policy';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('both tenant migrations preserve historical announcement, notification and users', async () => {
  const { rows: clubs } = await db.client.query('SELECT id, slug FROM "Club"');
  assert.equal(clubs.length, 1);
  assert.equal(clubs[0].slug, 'sr-atalaiense');
  const { rows: notices } = await db.client.query('SELECT id, title, "clubId" FROM "Announcement" WHERE id=$1', ['legacy-notice']);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].title, 'Aviso anterior');
  assert.equal(notices[0].clubId, clubs[0].id);
  const { rows: notifications } = await db.client.query('SELECT id FROM "Notification" WHERE id=$1', ['legacy-notification']);
  assert.equal(notifications.length, 1);
  const { rows: users } = await db.client.query('SELECT count(*)::int AS n FROM "User"');
  const { rows: memberships } = await db.client.query('SELECT count(*)::int AS n FROM "ClubMembership" WHERE "clubId"=$1', [clubs[0].id]);
  // Membership backfill covers preexisting users; fixture users are added afterwards.
  assert.ok(users[0].n >= memberships[0].n);
  assert.equal(memberships[0].n, 1);
  assert.equal(db.migrationSnapshot.title, 'Aviso anterior');
});

test('club A/B scope keeps teams and finance charges separate with different roles', async () => {
  const a = 'sra-legacy-club';
  const b = 'synthetic-club-b';
  await db.prisma.club.create({ data: { id: b, slug: 'qa-club-b', name: 'QA Club B' } });
  await db.prisma.clubMembership.createMany({ data: [
    { clubId: a, userId: 'test-coordinator', role: 'ADMIN' },
    { clubId: b, userId: 'test-coordinator', role: 'GUARDIAN' },
  ] });
  // Reassign synthetic legacy roster atomically by unlinking first; parent tenant guards reject linked drift.
  await db.prisma.teamMembership.deleteMany({ where: { teamId: { in: ['team-a', 'team-b'] } } });
  await db.prisma.team.update({ where: { id: 'team-a' }, data: { clubId: a } });
  await db.prisma.team.update({ where: { id: 'team-b' }, data: { clubId: b } });
  await db.prisma.athlete.update({ where: { id: 'athlete-a' }, data: { clubId: a } });
  await db.prisma.athlete.update({ where: { id: 'athlete-b' }, data: { clubId: b } });
  await db.prisma.teamMembership.createMany({ data: [
    { teamId: 'team-a', athleteId: 'athlete-a' },
    { teamId: 'team-b', athleteId: 'athlete-b' },
  ] });
  await db.prisma.financeCharge.createMany({ data: [
    { id: 'tenant-charge-a', athleteId: 'athlete-a', clubId: a, description: 'QA A', amountCents: 1000, dueAt: new Date('2026-11-01') },
    { id: 'tenant-charge-b', athleteId: 'athlete-b', clubId: b, description: 'QA B', amountCents: 2000, dueAt: new Date('2026-11-01') },
  ] });
  const memberships = await db.prisma.clubMembership.findMany({ where: { userId: 'test-coordinator' } });
  const adminA = resolveClubMembership('test-coordinator', a, memberships);
  const guardianB = resolveClubMembership('test-coordinator', b, memberships);
  assert.equal(adminA, null, 'legacy multi-club association is ambiguous');
  assert.equal(canManageClubFinance(adminA), false);
  assert.equal(canManageClubFinance(guardianB), false);
  assert.equal(resolveClubMembership('test-coordinator', 'forged-club', memberships), null);
  assert.equal(sameClub(adminA, a, b), false);
  assert.deepEqual((await db.prisma.team.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['team-a']);
  assert.deepEqual((await db.prisma.team.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['team-b']);
  assert.deepEqual((await db.prisma.financeCharge.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['tenant-charge-a']);
  assert.deepEqual((await db.prisma.financeCharge.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['tenant-charge-b']);
  await db.prisma.opponentClub.createMany({ data: [
    { id: 'opponent-a', name: 'Opponent A', clubId: a },
    { id: 'opponent-b', name: 'Opponent B', clubId: b },
  ] });
  await db.prisma.match.createMany({ data: [
    { id: 'match-a', teamId: 'team-a', clubId: a, opponent: 'Opponent A', opponentClubId: 'opponent-a', kickoff: new Date('2026-11-01') },
    { id: 'match-b', teamId: 'team-b', clubId: b, opponent: 'Opponent B', opponentClubId: 'opponent-b', kickoff: new Date('2026-11-01') },
  ] });
  await db.prisma.trainingSession.createMany({ data: [
    { id: 'training-a', teamId: 'team-a', clubId: a, startsAt: new Date('2026-11-01'), durationMinutes: 90 },
    { id: 'training-b', teamId: 'team-b', clubId: b, startsAt: new Date('2026-11-01'), durationMinutes: 90 },
  ] });
  assert.deepEqual((await db.prisma.opponentClub.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['opponent-a']);
  assert.deepEqual((await db.prisma.opponentClub.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['opponent-b']);
  assert.deepEqual((await db.prisma.match.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['match-a']);
  assert.deepEqual((await db.prisma.match.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['match-b']);
  assert.deepEqual((await db.prisma.trainingSession.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['training-a']);
  assert.deepEqual((await db.prisma.trainingSession.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['training-b']);
  // An athlete from B must not be eligible for A's roster/attendance even with a forged team membership.
  assert.equal(await db.prisma.athlete.count({ where: { id: 'athlete-b', clubId: a } }), 0);
  assert.equal(await db.prisma.opponentClub.count({ where: { id: 'opponent-b', clubId: a } }), 0);

});

test('PostgreSQL rejects cross-club finance, match and roster references', async () => {
  const reject = async (sql: string, params: unknown[]) => {
    await assert.rejects(db.client.query(sql, params), (error: unknown) =>
      !!error && typeof error === 'object' && 'code' in error &&
      ['23503', '23514'].includes(String(error.code)));
  };
  await reject(
    'INSERT INTO "FinanceCharge" ("id","athleteId","clubId","description","amountCents","dueAt","updatedAt") VALUES ($1,$2,$3,$4,$5,NOW(),NOW())',
    ['cross-club-charge','athlete-b','sra-legacy-club','Rejected',100],
  );
  await reject(
    'INSERT INTO "Match" ("id","teamId","clubId","opponent","kickoff","updatedAt") VALUES ($1,$2,$3,$4,NOW(),NOW())',
    ['cross-club-match','team-b','sra-legacy-club','Rejected'],
  );
  await reject(
    'INSERT INTO "TeamMembership" ("teamId","athleteId") VALUES ($1,$2)',
    ['team-a','athlete-b'],
  );
});

test('monthly activation only opens same-club recurring charges in synthetic PostgreSQL', async () => {
  const { activateMonthlyCharges } = await import('../../lib/finance-monthly-activation');
  const old = process.env.SRA_MULTICLUB_ENABLED;
  try {
    const a = 'sra-legacy-club';
    const b = 'synthetic-club-b';
    await db.prisma.financeRecurrence.createMany({ data: [
      { id: 'qa-recurrence-a', athleteId: 'athlete-a', clubId: a, description: 'A', amountCents: 500, season: '2026/2027', startsOn: new Date('2026-10-01'), endsOn: new Date('2027-06-01') },
      { id: 'qa-recurrence-b', athleteId: 'athlete-b', clubId: b, description: 'B', amountCents: 500, season: '2026/2027', startsOn: new Date('2026-10-01'), endsOn: new Date('2027-06-01') },
    ] });
    await db.prisma.financeCharge.createMany({ data: [
      { id: 'qa-monthly-a', athleteId: 'athlete-a', clubId: a, recurrenceId: 'qa-recurrence-a', period: '2026-11', description: 'A', amountCents: 500, dueAt: new Date('2026-11-08'), status: 'PENDING' },
      { id: 'qa-monthly-b', athleteId: 'athlete-b', clubId: b, recurrenceId: 'qa-recurrence-b', period: '2026-11', description: 'B', amountCents: 500, dueAt: new Date('2026-11-08'), status: 'PENDING' },
    ] });
    process.env.SRA_MULTICLUB_ENABLED = 'true';
    const result = await activateMonthlyCharges(new Date('2026-11-10'));
    assert.equal(result.updated, 2);
    assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: 'qa-monthly-a' } })).status, 'OPEN');
    assert.equal((await db.prisma.financeCharge.findUniqueOrThrow({ where: { id: 'qa-monthly-b' } })).status, 'OPEN');
    assert.equal((await activateMonthlyCharges(new Date('2026-11-10'))).updated, 0);
  } finally {
    if (old === undefined) delete process.env.SRA_MULTICLUB_ENABLED;
    else process.env.SRA_MULTICLUB_ENABLED = old;
  }
});

test('email tenant gate rejects revoked memberships and inactive clubs', async () => {
  const { recipientTenantEligible } = await import('../../lib/email/worker');
  const clubId = 'synthetic-club-b';
  const userId = 'test-coordinator';
  const active = async () => {
    const [membership, club] = await Promise.all([
      db.prisma.clubMembership.findFirst({ where: { clubId, userId, isActive: true } }),
      db.prisma.club.findFirst({ where: { id: clubId, isActive: true } }),
    ]);
    return recipientTenantEligible(!!membership, !!club);
  };
  assert.equal(await active(), true);
  await db.prisma.clubMembership.update({ where: { clubId_userId: { clubId, userId } }, data: { isActive: false } });
  assert.equal(await active(), false, 'revoked membership must not receive mail');
  await db.prisma.clubMembership.update({ where: { clubId_userId: { clubId, userId } }, data: { isActive: true } });
  await db.prisma.club.update({ where: { id: clubId }, data: { isActive: false } });
  assert.equal(await active(), false, 'inactive club must not receive mail');
  await db.prisma.club.update({ where: { id: clubId }, data: { isActive: true } });
});

test('PostgreSQL rejects tenant reassignment of linked roster parents', async () => {
  const reject = async (sql: string, params: string[]) =>
    assert.rejects(db.client.query(sql, params), (error: unknown) =>
      !!error && typeof error === 'object' && 'code' in error && String(error.code) === '23514');
  await reject('UPDATE "Team" SET "clubId"=$1 WHERE id=$2', ['synthetic-club-b', 'team-a']);
  await reject('UPDATE "Athlete" SET "clubId"=$1 WHERE id=$2', ['synthetic-club-b', 'athlete-a']);
  assert.equal((await db.prisma.team.findUniqueOrThrow({ where: { id: 'team-a' } })).clubId, 'sra-legacy-club');
  assert.equal((await db.prisma.athlete.findUniqueOrThrow({ where: { id: 'athlete-a' } })).clubId, 'sra-legacy-club');
});
