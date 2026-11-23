import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {currentUser,sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {canPerformClubAction} from '../../../lib/club-permissions';
export async function GET(req:NextRequest){
 const user=await currentUser();
 if(!user)return NextResponse.json({error:'Acesso negado'},{status:403});
 const session=await sessionContext();
 const globalAdmin=session?.user.id===user.id&&user.role === 'SUPER_ADMIN'&&!session.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const role=scope?.role??user.role;
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role))return NextResponse.json({error:'Acesso negado'},{status:403});
 if(scope){const checks=await Promise.all([canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'MATCHES',action:'VIEW'}),canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'VIEW'}),canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'ATHLETES',action:'VIEW'})]);if(checks.some(value=>!value))return NextResponse.json({error:'Sem permissão para consultar estatísticas da equipa'},{status:403});}
 const teamId=req.nextUrl.searchParams.get('teamId')||'';
 if(!teamId)return NextResponse.json({error:'Seleciona uma equipa'},{status:400});
 const team=await prisma.team.findUnique({where:{id:teamId},select:{id:true,clubId:true,coaches:{select:{userId:true}}}});
 if(!team||(scope&&team.clubId!==scope.clubId))return NextResponse.json({error:'Equipa não encontrada'},{status:404});
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(role)&&!team.coaches.some(c=>c.userId===user.id))return NextResponse.json({error:'Acesso negado'},{status:403});
 const members=await prisma.teamMembership.findMany({where:{teamId,...(scope?{athlete:{clubId:scope.clubId}}:{})},select:{athlete:{select:{id:true,name:true,jerseyNumber:true}}},orderBy:{athlete:{name:'asc'}}});
 const [matches,rows]=await Promise.all([
  prisma.match.findMany({where:{teamId,status:'COMPLETED',...(scope?{clubId:scope.clubId}:{})},select:{goalsFor:true,goalsAgainst:true}}),
  prisma.matchPlayerStat.findMany({where:{match:{teamId,status:'COMPLETED',...(scope?{clubId:scope.clubId}:{})}},select:{athleteId:true,calledUp:true,played:true,starter:true,minutes:true,goals:true,assists:true,rating:true}}),
 ]);
 const summary={
  games:matches.length,
  wins:matches.filter(m=>(m.goalsFor??0)>(m.goalsAgainst??0)).length,
  draws:matches.filter(m=>m.goalsFor===m.goalsAgainst).length,
  losses:matches.filter(m=>(m.goalsFor??0)<(m.goalsAgainst??0)).length,
  goalsFor:matches.reduce((n,m)=>n+(m.goalsFor??0),0),
  goalsAgainst:matches.reduce((n,m)=>n+(m.goalsAgainst??0),0),
 };
 const stats=members.map(({athlete})=>{
  const own=rows.filter(r=>r.athleteId===athlete.id),played=own.filter(r=>r.played),rated=played.filter(r=>r.rating!==null);
  return {...athlete,callups:own.filter(r=>r.calledUp).length,games:played.length,starts:played.filter(r=>r.starter).length,minutes:played.reduce((n,r)=>n+r.minutes,0),goals:played.reduce((n,r)=>n+r.goals,0),assists:played.reduce((n,r)=>n+r.assists,0),averageRating:rated.length?Math.round(rated.reduce((n,r)=>n+(r.rating||0),0)/rated.length*10)/10:null};
 });
 return NextResponse.json({summary,stats});
}
