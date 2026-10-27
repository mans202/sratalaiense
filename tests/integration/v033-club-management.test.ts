import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async () => { db = await createTestDatabase(); });
after(async () => { await db?.close(); });

test('v0.33 migration preserves legacy club and adds institutional fields', async () => {
  const club = await db.prisma.club.findUniqueOrThrow({ where: { id: 'sra-legacy-club' } });
  assert.equal(club.slug, 'sr-atalaiense');
  assert.equal(club.address, null);
  assert.equal(club.logoUrl, null);
  const updated = await db.prisma.club.update({
    where: { id: club.id },
    data: { address: 'Morada QA', email: 'qa@example.invalid', phone: '+351 210 000 000', website: 'https://example.invalid', logoUrl: 'https://example.invalid/logo.png' },
  });
  assert.equal(updated.address, 'Morada QA');
  assert.equal(updated.logoUrl, 'https://example.invalid/logo.png');
  assert.equal(await db.prisma.club.count(), 1);
  assert.equal(await db.prisma.user.count(), 6);
});

test('club membership supports per-club roles without modifying global user role', async () => {
  const club = await db.prisma.club.create({ data: { slug: 'qa-v033', name: 'Clube QA' } });
  const member = await db.prisma.clubMembership.upsert({
    where: { clubId_userId: { clubId: club.id, userId: 'test-coach' } },
    create: { clubId: club.id, userId: 'test-coach', role: 'COORDINATOR' },
    update: { role: 'COORDINATOR' },
  });
  assert.equal(member.role, 'COORDINATOR');
  assert.equal((await db.prisma.user.findUniqueOrThrow({ where: { id: 'test-coach' } })).role, 'COACH');
  await db.prisma.clubMembership.update({ where: { clubId_userId: { clubId: club.id, userId: 'test-coach' } }, data: { isActive: false } });
  assert.equal(await db.prisma.clubMembership.count({ where: { clubId: club.id, isActive: true } }), 0);
});
