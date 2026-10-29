import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createTestDatabase } from '../helpers/test-database';
test('database rejects second association, including inactive, and global demotion',async()=>{
 const db=await createTestDatabase();
 try {
  await db.client.query(await readFile('prisma/migrations/20261029120000_single_club_users/migration.sql','utf8'));
  await db.prisma.club.create({data:{id:'single-b',slug:'single-b',name:'Single B'}});
  await assert.rejects(db.prisma.clubMembership.create({data:{clubId:'single-b',userId:'test-admin',role:'ADMIN',isActive:false}}));
  await db.prisma.user.update({where:{id:'test-admin'},data:{role:'SUPER_ADMIN'}});
  await db.prisma.clubMembership.create({data:{clubId:'single-b',userId:'test-admin',role:'ADMIN'}});
  await assert.rejects(db.prisma.user.update({where:{id:'test-admin'},data:{role:'ADMIN'}}));
  assert.equal((await db.prisma.user.findUniqueOrThrow({where:{id:'test-admin'}})).role,'SUPER_ADMIN');
 } finally {await db.close();}
});
