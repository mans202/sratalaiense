import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
import { canAccessAthlete } from '../../../lib/sports-policy';

export async function GET(req: NextRequest) {
 const user=await currentUser();
 if(!user || !['ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(user.role)) return NextResponse.json({error:'Acesso negado'},{status:403});
 const athleteId=req.nextUrl.searchParams.get('athleteId')||'';
 if(!athleteId) return NextResponse.json({error:'Atleta obrigatório'},{status:400});
 const athlete=await prisma.athlete.findUnique({
  where:{id:athleteId},
  select:{id:true,name:true,photoDataUrl:true,memberships:{select:{team:{select:{id:true,name:true,season:true,coaches:{select:{userId:true}}}}}}}
 });
 if(!athlete)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
 if(!canAccessAthlete(user,athlete.memberships.flatMap(m=>m.team.coaches.map(c=>c.userId))))
  return NextResponse.json({error:'Acesso negado'},{status:403});
 const evaluations=await prisma.evaluation.findMany({
  where:{athleteId,...(['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(user.role)?{}:{OR:[{status:'PUBLISHED'},{authorId:user.id}]})},
  select:{id:true,status:true,createdAt:true,author:{select:{name:true}},team:{select:{name:true,season:true}},scores:{select:{criterion:true,score:true}}},
  orderBy:{createdAt:'asc'}
 });
 const seasons=[...new Map(athlete.memberships.map(m=>[m.team.id,{id:m.team.id,name:m.team.name,season:m.team.season}])).values()]
  .sort((a,b)=>a.season.localeCompare(b.season)||a.name.localeCompare(b.name));
 const published=evaluations.filter(e=>e.status==='PUBLISHED');
 const criteria=[...new Set(published.flatMap(e=>e.scores.map(s=>s.criterion)))].sort();
 const evolution=criteria.map(criterion=>({
  criterion,
  history:published.flatMap(e=>e.scores.filter(s=>s.criterion===criterion).map(s=>({date:e.createdAt,score:s.score}))),
 }));
 return NextResponse.json({athlete:{id:athlete.id,name:athlete.name,photoDataUrl:athlete.photoDataUrl},seasons,evaluations,evolution});
}
