import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase({ seedLegacyMatchV071: true }); });
after(async () => { await db?.close(); });

test('v0.71 preserves a pre-existing legacy status and defaults its sheet to OPEN', async () => {
  const legacy = await db.prisma.match.findUniqueOrThrow({ where: { id: 'legacy-match-v071' } });
  assert.equal(legacy.status, 'POSTPONED');
  assert.equal(legacy.sheetStatus, 'OPEN');
  assert.equal(legacy.archivedAt, null);
  const stillLegacy = await db.prisma.match.update({ where: { id: legacy.id }, data: { opponent: 'Adversário histórico atualizado' } });
  assert.equal(stillLegacy.status, 'POSTPONED');
});

test('v0.71 defaults new match sheets to OPEN and blocks Match edits after close', async () => {
  const match = await db.prisma.match.create({
    data: { id: 'match-sheet-close', teamId: 'team-a', opponent: 'Adversário QA', kickoff: new Date('2026-12-10T10:00:00Z') },
  });
  assert.equal(match.sheetStatus, 'OPEN');
  assert.equal(match.archivedAt, null);

  await db.prisma.match.update({ where: { id: match.id }, data: { sheetStatus: 'CLOSED' } });
  await assert.rejects(
    db.prisma.match.update({ where: { id: match.id }, data: { opponent: 'Alteração indevida' } }),
    /closed or archived/i,
  );
  const unchanged = await db.prisma.match.findUniqueOrThrow({ where: { id: match.id } });
  assert.equal(unchanged.opponent, 'Adversário QA');
  assert.equal(unchanged.sheetStatus, 'CLOSED');
});

test('v0.71 serializes player-stat writes against close and archive transitions', async () => {
  const match = await db.prisma.match.create({
    data: { id: 'match-sheet-player', teamId: 'team-a', opponent: 'Adversário QA', kickoff: new Date('2026-12-11T10:00:00Z') },
  });
  await db.prisma.matchPlayerStat.create({
    data: { matchId: match.id, athleteId: 'athlete-a', calledUp: true },
  });
  await db.prisma.match.update({ where: { id: match.id }, data: { sheetStatus: 'CLOSED' } });
  await assert.rejects(
    db.prisma.matchPlayerStat.update({
      where: { matchId_athleteId: { matchId: match.id, athleteId: 'athlete-a' } },
      data: { minutes: 45 },
    }),
    /closed or archived/i,
  );

  await db.prisma.match.update({ where: { id: match.id }, data: { sheetStatus: 'OPEN' } });
  await db.prisma.matchPlayerStat.update({
    where: { matchId_athleteId: { matchId: match.id, athleteId: 'athlete-a' } },
    data: { minutes: 45 },
  });
  assert.equal((await db.prisma.matchPlayerStat.findUniqueOrThrow({
    where: { matchId_athleteId: { matchId: match.id, athleteId: 'athlete-a' } },
  })).minutes, 45);

  await db.prisma.match.update({ where: { id: match.id }, data: { sheetStatus: 'CLOSED', archivedAt: new Date() } });
  await assert.rejects(
    db.prisma.matchPlayerStat.delete({
      where: { matchId_athleteId: { matchId: match.id, athleteId: 'athlete-a' } },
    }),
    /closed or archived/i,
  );
  assert.equal(await db.prisma.matchPlayerStat.count({ where: { matchId: match.id, athleteId: 'athlete-a' } }), 1);
});

test('v0.71 uses logical archive and prevents physical match deletion', async () => {
  const match = await db.prisma.match.create({
    data: { id: 'match-sheet-archive', teamId: 'team-a', opponent: 'Histórico QA', kickoff: new Date('2026-12-12T10:00:00Z') },
  });
  const archivedAt = new Date();
  const archived = await db.prisma.match.update({
    where: { id: match.id }, data: { sheetStatus: 'CLOSED', archivedAt },
  });
  assert.equal(archived.sheetStatus, 'CLOSED');
  assert.equal(archived.archivedAt?.getTime(), archivedAt.getTime());
  await assert.rejects(
    db.prisma.match.delete({ where: { id: match.id } }),
    /Physical match deletion is disabled/i,
  );
  assert.equal(await db.prisma.match.count({ where: { id: match.id } }), 1);
});

test('v0.71 does not permit new matches to use legacy POSTPONED or CANCELLED statuses', async () => {
  await assert.rejects(db.prisma.match.create({
    data: { id: 'match-new-postponed', teamId: 'team-a', opponent: 'Legado QA', kickoff: new Date(), status: 'POSTPONED' },
  }), /Legacy match statuses cannot be used/i);
  await assert.rejects(db.prisma.match.create({
    data: { id: 'match-new-cancelled', teamId: 'team-a', opponent: 'Legado QA', kickoff: new Date(), status: 'CANCELLED' },
  }), /Legacy match statuses cannot be used/i);
});
