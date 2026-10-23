/**
 * Synthetic fixtures for an ISOLATED QA database only.
 * Never run against production or shared preview environments.
 * Usage: QA_ISOLATED=true QA_DATABASE_HOST=<qa-db-host> QA_PROJECT_NAME=sra-qa-isolated-v017 DATABASE_URL=<qa-url> npx tsx scripts/qa-seed.ts
 */
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';

if (process.env.QA_ISOLATED !== 'true') throw new Error('QA_ISOLATED=true is required');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const parsed = new URL(url);
const expectedHost = process.env.QA_DATABASE_HOST;
if (!expectedHost || parsed.hostname !== expectedHost) throw new Error('QA_DATABASE_HOST must match the isolated database host');
if (!/qa|test|isolated/i.test(process.env.QA_PROJECT_NAME || '')) throw new Error('QA_PROJECT_NAME must identify an isolated QA project');
if (!process.env.PRODUCTION_DATABASE_HOST) throw new Error('PRODUCTION_DATABASE_HOST is required for isolation comparison');
if (parsed.hostname === process.env.PRODUCTION_DATABASE_HOST) throw new Error('Production database host is forbidden');
const prisma = new PrismaClient();
async function main(){
 const suffix=randomBytes(6).toString('hex');
 const password=randomBytes(24).toString('base64url');
 const passwordHash=await hash(password,12);
 const users=await Promise.all((['ADMIN','COORDINATOR','COACH','GUARDIAN'] as const).map(role=>
  prisma.user.create({data:{email:`qa-${role.toLowerCase()}-${suffix}@example.invalid`,name:`QA ${role}`,role,passwordHash,isActive:true}})
 ));
 const team=await prisma.team.create({data:{name:`QA Team ${suffix}`,season:'2026/2027'}});
 const athlete=await prisma.athlete.create({data:{name:`QA Athlete ${suffix}`,memberships:{create:{teamId:team.id}},guardians:{create:{userId:users[3].id}}}});
 await prisma.coachAssignment.create({data:{teamId:team.id,userId:users[2].id}});
 console.log(JSON.stringify({fixture:suffix,teamId:team.id,athleteId:athlete.id,accounts:users.map(u=>({role:u.role,email:u.email})),password},null,2));
}
main().finally(()=>prisma.$disconnect());
