import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
import { canManagePostMatchAnalysis, matchBelongsToClub } from '../../lib/match-access-policy';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('v0.54 post-match authorization matrix is enforced by the shared API policy', () => {
  for (const role of ['SUPER_ADMIN', 'COORDINATOR', 'COACH']) assert.equal(canManagePostMatchAnalysis(role), true);
  for (const role of ['CLUB_MANAGER', 'ADMIN', 'ADMINISTRATIVE', 'GUARDIAN']) assert.equal(canManagePostMatchAnalysis(role), false);
});

test('v0.54 match and report data remain isolated between two clubs in PostgreSQL', async () => {
  const clubA = 'sra-legacy-club';
  const clubB = await db.prisma.club.create({ data: { id: 'v054-club-b', slug: 'v054-club-b', name: 'v0.54 Club B' } });

  await db.prisma.teamMembership.deleteMany({ where: { teamId: { in: ['team-a', 'team-b'] } } });
  await db.prisma.team.update({ where: { id: 'team-a' }, data: { clubId: clubA } });
  await db.prisma.team.update({ where: { id: 'team-b' }, data: { clubId: clubB.id } });
  await db.prisma.athlete.update({ where: { id: 'athlete-a' }, data: { clubId: clubA } });
  await db.prisma.athlete.update({ where: { id: 'athlete-b' }, data: { clubId: clubB.id } });
  await db.prisma.teamMembership.createMany({ data: [
    { teamId: 'team-a', athleteId: 'athlete-a' },
    { teamId: 'team-b', athleteId: 'athlete-b' },
  ] });

  await db.prisma.match.createMany({ data: [
    { id: 'v054-match-a', teamId: 'team-a', clubId: clubA, opponent: 'A', kickoff: new Date('2026-11-20T15:00:00Z'), status: 'COMPLETED', goalsFor: 2, goalsAgainst: 1, collectiveReport: { statistics: 'club A report' } },
    { id: 'v054-match-b', teamId: 'team-b', clubId: clubB.id, opponent: 'B', kickoff: new Date('2026-11-20T15:00:00Z'), status: 'COMPLETED', goalsFor: 9, goalsAgainst: 0, collectiveReport: { statistics: 'club B private report' } },
  ] });

  const clubAMatches = await db.prisma.match.findMany({ where: { clubId: clubA }, select: { id: true, collectiveReport: true, goalsFor: true } });
  const clubBMatches = await db.prisma.match.findMany({ where: { clubId: clubB.id }, select: { id: true, collectiveReport: true, goalsFor: true } });
  assert.deepEqual(clubAMatches.map(match => match.id), ['v054-match-a']);
  assert.deepEqual(clubBMatches.map(match => match.id), ['v054-match-b']);
  assert.equal(clubAMatches[0].collectiveReport && (clubAMatches[0].collectiveReport as {statistics:string}).statistics, 'club A report');
  assert.equal(clubBMatches[0].collectiveReport && (clubBMatches[0].collectiveReport as {statistics:string}).statistics, 'club B private report');
  assert.equal(matchBelongsToClub(clubB.id, clubA), false);
  assert.equal(matchBelongsToClub(clubA, clubA), true);
});
