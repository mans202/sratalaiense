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
  const isolatedTeam = await db.prisma.team.create({ data: { id: 'season-qa-team', name: 'Season QA', season: historic.season, clubId } });
  await db.prisma.team.update({ where: { id: isolatedTeam.id }, data: { sportsSeasonId: season.id } });
  assert.deepEqual(await db.prisma.team.findUniqueOrThrow({ where: { id: historic.id } }), historic);
  const linked = await db.prisma.team.findUniqueOrThrow({ where: { id: isolatedTeam.id } });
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

test('structured season rejects foreign club, null owner and mismatched historical label', async () => {
  const team = await db.prisma.team.findUniqueOrThrow({ where: { id: 'season-qa-team' } });
  const other = await db.prisma.club.create({ data: { slug: 'foreign-season-owner', name: 'Foreign season owner' } });
  const foreignSeason = await db.prisma.sportsSeason.create({ data: {
    clubId: other.id, label: team.season, startsAt: new Date('2026-07-01'), endsAt: new Date('2027-06-30'),
  } });
  await assert.rejects(db.prisma.team.update({ where: { id: team.id }, data: { sportsSeasonId: foreignSeason.id } }));
  await assert.rejects(db.prisma.team.update({ where: { id: team.id }, data: { sportsSeasonId: foreignSeason.id, clubId: null } }));
  const wrongYear = await db.prisma.sportsSeason.create({ data: {
    clubId: team.clubId!, label: '2027/2028', startsAt: new Date('2027-07-01'), endsAt: new Date('2028-06-30'),
  } });
  await assert.rejects(db.prisma.team.update({ where: { id: team.id }, data: { sportsSeasonId: wrongYear.id } }));
  const unchanged = await db.prisma.team.findUniqueOrThrow({ where: { id: team.id } });
  assert.equal(unchanged.clubId, team.clubId);
  assert.equal(unchanged.season, team.season);
  assert.equal(unchanged.sportsSeasonId, team.sportsSeasonId);
});
