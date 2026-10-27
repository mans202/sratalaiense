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
  await db.prisma.team.update({ where: { id: 'team-a' }, data: { clubId: a } });
  await db.prisma.team.update({ where: { id: 'team-b' }, data: { clubId: b } });
  await db.prisma.athlete.update({ where: { id: 'athlete-a' }, data: { clubId: a } });
  await db.prisma.athlete.update({ where: { id: 'athlete-b' }, data: { clubId: b } });
  await db.prisma.financeCharge.createMany({ data: [
    { id: 'tenant-charge-a', athleteId: 'athlete-a', clubId: a, description: 'QA A', amountCents: 1000, dueAt: new Date('2026-11-01') },
    { id: 'tenant-charge-b', athleteId: 'athlete-b', clubId: b, description: 'QA B', amountCents: 2000, dueAt: new Date('2026-11-01') },
  ] });
  const memberships = await db.prisma.clubMembership.findMany({ where: { userId: 'test-coordinator' } });
  const adminA = resolveClubMembership('test-coordinator', a, memberships);
  const guardianB = resolveClubMembership('test-coordinator', b, memberships);
  assert.equal(canManageClubFinance(adminA), true);
  assert.equal(canManageClubFinance(guardianB), false);
  assert.equal(resolveClubMembership('test-coordinator', 'forged-club', memberships), null);
  assert.equal(sameClub(adminA, a, b), false);
  assert.deepEqual((await db.prisma.team.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['team-a']);
  assert.deepEqual((await db.prisma.team.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['team-b']);
  assert.deepEqual((await db.prisma.financeCharge.findMany({ where: { clubId: a }, select: { id: true } })).map(x => x.id), ['tenant-charge-a']);
  assert.deepEqual((await db.prisma.financeCharge.findMany({ where: { clubId: b }, select: { id: true } })).map(x => x.id), ['tenant-charge-b']);
});
