import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser, sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canAccessDashboard } from '../../../lib/sports-policy';

export async function GET(req:NextRequest) {
 const user=await currentUser();
 if(!user||!canAccessDashboard(user))return NextResponse.json({error:'Acesso negado'},{status:403});
 const session=await sessionContext();
 const globalAdmin=user.role==='SUPER_ADMIN'&&!session?.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const role=scope?.role??user.role;
 if(!['SUPER_ADMIN','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const isAdmin=role!=='COACH';
 const season=req.nextUrl.searchParams.get('season')||'';
 if(season && !/^20\d{2}\/20\d{2}$/.test(season))return NextResponse.json({error:'Época inválida'},{status:400});
 const teamFilter={...(scope?{clubId:scope.clubId}:{}),...(isAdmin?{}:{coaches:{some:{userId:user.id}}}),...(season?{season}:{})};
 const availableTeams=await prisma.team.findMany({where:{...(scope?{clubId:scope.clubId}:{}),...(isAdmin?{}:{coaches:{some:{userId:user.id}}})},select:{season:true},distinct:['season'],orderBy:{season:'desc'}});
 const teams=await prisma.team.findMany({where:teamFilter,select:{id:true,name:true,season:true,members:{select:{athleteId:true}},coaches:{select:{userId:true}}},orderBy:[{season:'desc'},{name:'asc'}]});
 const athleteIds=[...new Set(teams.flatMap(t=>t.members.map(m=>m.athleteId)))];
 const athleteFilter={id:{in:athleteIds},...(scope?{clubId:scope.clubId}:{})};
 const evaluationFilter={teamId:{in:teams.map(t=>t.id)},...(scope?{team:{clubId:scope.clubId}}:{}),...(isAdmin?{}:{OR:[{status:'PUBLISHED' as const},{authorId:user.id}]})};
 const [athletes,coachCount,evaluations]=await Promise.all([
  prisma.athlete.count({where:athleteFilter}),
  Promise.resolve(new Set(teams.flatMap(t=>t.coaches.map(c=>c.userId))).size),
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
 return NextResponse.json({evaluationScope:'TEAM_SEASON',selectedSeason:season,availableSeasons:availableTeams.map(t=>t.season),scope:isAdmin?'GLOBAL':'ASSIGNED_TEAMS',counts:{teams:teams.length,athletes,coaches:coachCount,evaluations:evaluations.length,published:published.length,drafts:evaluations.length-published.length},average,seasons,recent});
}
