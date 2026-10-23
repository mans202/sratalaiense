/** Synthetic QA fixtures. Never execute against production. */
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';

const url = process.env.DATABASE_URL;
if (process.env.QA_ISOLATED !== 'true' || !url) throw new Error('Isolated QA database required');
const host = new URL(url).hostname;
if (!process.env.QA_DATABASE_HOST || host !== process.env.QA_DATABASE_HOST) throw new Error('QA host mismatch');
if (!process.env.PRODUCTION_DATABASE_HOST || host === process.env.PRODUCTION_DATABASE_HOST) throw new Error('Production database forbidden');
if (!/qa|test|isolated/i.test(process.env.QA_PROJECT_NAME || '')) throw new Error('QA project marker required');
const password = process.env.QA_TEST_PASSWORD;
if (!password || password.length < 24) throw new Error('Provide a strong QA_TEST_PASSWORD through a secure channel');
const prisma = new PrismaClient();
async function main() {
  const suffix = randomBytes(6).toString('hex');
  const passwordHash = await hash(password!, 12);
  const users = await Promise.all((['ADMIN','COORDINATOR','COACH','GUARDIAN'] as const).map(role =>
    prisma.user.create({data:{email:`qa-${role.toLowerCase()}-${suffix}@example.invalid`,name:`QA ${role}`,role,passwordHash,isActive:true}})
  ));
  const team = await prisma.team.create({data:{name:`QA Team ${suffix}`,season:'2026/2027'}});
  const athlete = await prisma.athlete.create({data:{name:`QA Athlete ${suffix}`,memberships:{create:{teamId:team.id}},guardians:{create:{userId:users[3].id}}}});
  await prisma.coachAssignment.create({data:{teamId:team.id,userId:users[2].id}});
  console.log(JSON.stringify({fixture:suffix,teamId:team.id,athleteId:athlete.id,accounts:users.map(u=>({role:u.role,email:u.email}))},null,2));
}
main().finally(()=>prisma.$disconnect());
