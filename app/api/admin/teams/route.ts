import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';
export async function GET() {
  const user = await currentUser();
  if (!user || !['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user.role)) return NextResponse.json({error:'Acesso negado'},{status:403});
  const teams = await prisma.team.findMany({include:{_count:{select:{members:true,coaches:true}}},orderBy:[{season:'desc'},{name:'asc'}]});
  return NextResponse.json({teams});
}
export async function POST(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user?.role||'')) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  if(!name||name.length>100||!/^20\d{2}\/20\d{2}$/.test(season)) return NextResponse.json({error:'Nome ou época inválidos (ex.: 2026/2027)'},{status:400});
  const team=await prisma.team.create({data:{name,season}});
  return NextResponse.json({team},{status:201});
}
export async function PATCH(req:NextRequest) {
  const user=await currentUser();
  if(!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user?.role||'')) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const id=typeof b?.id==='string'?b.id:'';
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  if(!id||!name||name.length>100||!/^20\d{2}\/20\d{2}$/.test(season)) return NextResponse.json({error:'Dados inválidos'},{status:400});
  const found=await prisma.team.findUnique({where:{id}});
  if(!found)return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  return NextResponse.json({team:await prisma.team.update({where:{id},data:{name,season}})});
}