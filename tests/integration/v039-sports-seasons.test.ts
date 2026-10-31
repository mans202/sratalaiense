import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('v0.39 migration preserves historical team seasons and permits structured seasons', async () => {
  const historic = await db.prisma.team.findUniqueOrThrow({ where: { id: 'team-a' } });
  assert.equal(historic.season, '2026/2027');
  assert.equal(historic.sportsSeasonId, null);
  const clubId = 'sra-legacy-club';
  const season = await db.prisma.sportsSeason.create({
    data: { clubId, label: '2026/2027', startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') },
  });
  await db.prisma.team.update({ where: { id: historic.id }, data: { sportsSeasonId: season.id } });
  const linked = await db.prisma.team.findUniqueOrThrow({ where: { id: historic.id } });
  assert.equal(linked.season, historic.season);
  assert.equal(linked.sportsSeasonId, season.id);
  await assert.rejects(db.prisma.sportsSeason.create({
    data: { clubId, label: '2026/2027', startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') },
  }));
});

test('v0.39 season uniqueness is per club, not global', async () => {
  const secondClub = await db.prisma.club.create({ data: { slug: 'season-qa-club', name: 'Season QA Club' } });
  const season = await db.prisma.sportsSeason.create({
    data: { clubId: secondClub.id, label: '2026/2027', startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30') },
  });
  assert.equal(season.clubId, secondClub.id);
  assert.equal(await db.prisma.sportsSeason.count({ where: { clubId: secondClub.id } }), 1);
});
