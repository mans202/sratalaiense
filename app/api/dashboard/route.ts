import { NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';

export async function GET() {
 const user=await currentUser();
 if(!user||!['ADMIN','COACH','COORDINATOR'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 if(user.role==='COORDINATOR')return NextResponse.json({error:'O âmbito de acesso dos coordenadores ainda não está configurado.'},{status:403});
 const isAdmin=user.role==='ADMIN';
 const teamFilter=isAdmin?{}:{coaches:{some:{userId:user.id}}};
 const teams=await prisma.team.findMany({where:teamFilter,select:{id:true,name:true,season:true,members:{select:{athleteId:true}},coaches:{select:{userId:true}}},orderBy:[{season:'desc'},{name:'asc'}]});
 const teamIds=teams.map(t=>t.id);
 const athleteIds=[...new Set(teams.flatMap(t=>t.members.map(m=>m.athleteId)))];
 const athleteFilter=isAdmin?{}:{id:{in:athleteIds}};
 const evaluationFilter=isAdmin?{}:{athleteId:{in:athleteIds},OR:[{status:'PUBLISHED' as const},{authorId:user.id}]};
 const [athletes,coachCount,evaluations]=await Promise.all([
  prisma.athlete.count({where:athleteFilter}),
  isAdmin?prisma.user.count({where:{role:'COACH'}}):Promise.resolve(new Set(teams.flatMap(t=>t.coaches.map(c=>c.userId))).size),
  prisma.evaluation.findMany({where:evaluationFilter,select:{id:true,status:true,createdAt:true,athleteId:true,scores:{select:{criterion:true,score:true}}},orderBy:{createdAt:'desc'}})
 ]);
 const published=evaluations.filter(e=>e.status==='PUBLISHED');
 const scores=published.flatMap(e=>e.scores.map(s=>s.score));
 const average=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null;
 const seasons=[...new Set(teams.map(t=>t.season))].sort().reverse().map(season=>({
  season,teams:teams.filter(t=>t.season===season).length,
  athletes:new Set(teams.filter(t=>t.season===season).flatMap(t=>t.members.map(m=>m.athleteId))).size
 }));
 const recent=evaluations.slice(0,8).map(e=>({id:e.id,athleteId:e.athleteId,status:e.status,date:e.createdAt}));
 return NextResponse.json({scope:isAdmin?'GLOBAL':'ASSIGNED_TEAMS',counts:{teams:teams.length,athletes,coaches:coachCount,evaluations:evaluations.length,published:published.length,drafts:evaluations.length-published.length},average,seasons,recent});
}
