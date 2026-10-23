import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
export async function GET() {
  const user=await currentUser();
  if(!user||!['ADMIN','COORDINATOR'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  return NextResponse.json({athletes:await prisma.athlete.findMany({include:{memberships:{include:{team:true}}},orderBy:{name:'asc'}})});
}
export async function POST(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR'].includes(user?.role||''))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const name=typeof b?.name==='string'?b.name.trim():'';
  if(name.length<2||name.length>120)return NextResponse.json({error:'Nome inválido'},{status:400});
  return NextResponse.json({athlete:await prisma.athlete.create({data:{name}})},{status:201});
}
export async function PATCH(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR'].includes(user?.role||''))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const id=typeof b?.id==='string'?b.id:'';
  const name=typeof b?.name==='string'?b.name.trim():'';
  if(!id||name.length<2||name.length>120)return NextResponse.json({error:'Dados inválidos'},{status:400});
  if(!await prisma.athlete.findUnique({where:{id}}))return NextResponse.json({error:'Atleta não encontrado'},{status:404});
  return NextResponse.json({athlete:await prisma.athlete.update({where:{id},data:{name}})});
}