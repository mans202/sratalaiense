import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '../helpers/test-database';
let db: Awaited<ReturnType<typeof createTestDatabase>>;
before(async()=>{db=await createTestDatabase();});
after(async()=>{await db?.close();});
test('v0.20 supports only F5, F7 and F11 and preserves unconfigured teams',async()=>{
 const team=await db.prisma.team.findUniqueOrThrow({where:{id:'team-a'}});
 assert.equal(team.gameFormat,null);
 await db.prisma.team.update({where:{id:team.id},data:{gameFormat:'F7'}});
 assert.equal((await db.prisma.team.findUniqueOrThrow({where:{id:team.id}})).gameFormat,'F7');
 await assert.rejects(db.client.query('UPDATE "Team" SET "gameFormat"=$1 WHERE id=$2',['F9',team.id]),(e:unknown)=>!!e&&typeof e==='object'&&'code'in e&&String(e.code)==='23514');
});
test('v0.20 tactical models can only reference a team in the same club',async()=>{
 const team=await db.prisma.team.findUniqueOrThrow({where:{id:'team-a'}});
 assert.ok(team.clubId);
 const other=await db.prisma.club.create({data:{slug:'v020-other-club',name:'v0.20 Other Club'}});
 const otherTeam=await db.prisma.team.create({data:{id:'v020-other-team',name:'Other team',season:team.season,clubId:other.id}});
 await db.prisma.tacticalGameModel.create({data:{id:'v020-valid-model',clubId:team.clubId!,teamId:team.id,name:'Modelo F7',principles:{offensive:'possession'}}});
 await assert.rejects(db.prisma.tacticalGameModel.create({data:{id:'v020-cross-club-model',clubId:team.clubId!,teamId:otherTeam.id,name:'Invalid model',principles:{}}}));
});
