import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
export async function GET() {
  const user=await currentUser();
  if(!user||!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  const [memberships,coaches,users]=await Promise.all([
    prisma.teamMembership.findMany(),
    prisma.coachAssignment.findMany(),
    prisma.user.findMany({where:{role:'COACH'},select:{id:true,name:true,email:true}})
  ]);
  return NextResponse.json({memberships,coaches,users});
}
export async function POST(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user?.role||''))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const teamId=typeof b?.teamId==='string'?b.teamId:'';
  const targetId=typeof b?.targetId==='string'?b.targetId:'';
  if(!teamId||!targetId||!['athlete','coach'].includes(b?.kind))return NextResponse.json({error:'Dados inválidos'},{status:400});
  if(!await prisma.team.findUnique({where:{id:teamId}}))return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  if(b.kind==='coach'){
    const coach=await prisma.user.findUnique({where:{id:targetId}});
    if(coach?.role!=='COACH')return NextResponse.json({error:'Treinador inválido'},{status:400});
    await prisma.coachAssignment.upsert({where:{teamId_userId:{teamId,userId:targetId}},create:{teamId,userId:targetId},update:{}});
  } else {
    if(!await prisma.athlete.findUnique({where:{id:targetId}}))return NextResponse.json({error:'Atleta inválido'},{status:400});
    await prisma.teamMembership.upsert({where:{teamId_athleteId:{teamId,athleteId:targetId}},create:{teamId,athleteId:targetId},update:{}});
  }
  return NextResponse.json({ok:true});
}
export async function DELETE(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user?.role||''))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const teamId=typeof b?.teamId==='string'?b.teamId:'';
  const targetId=typeof b?.targetId==='string'?b.targetId:'';
  if(!teamId||!targetId||!['athlete','coach'].includes(b?.kind))return NextResponse.json({error:'Dados inválidos'},{status:400});
  if(b.kind==='coach')await prisma.coachAssignment.deleteMany({where:{teamId,userId:targetId}});
  else await prisma.teamMembership.deleteMany({where:{teamId,athleteId:targetId}});
  return NextResponse.json({ok:true});
}