import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {currentUser,sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {canPerformClubAction} from '../../../lib/club-permissions';
import {summarizeTeamMatchStats} from '../../../lib/match-summary';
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
 const team=await prisma.team.findUnique({where:{id:teamId},select:{id:true,clubId:true,season:true,coaches:{select:{userId:true}}}});
 if(!team||(scope&&team.clubId!==scope.clubId))return NextResponse.json({error:'Equipa não encontrada'},{status:404});
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(role)&&!team.coaches.some(c=>c.userId===user.id))return NextResponse.json({error:'Acesso negado'},{status:403});
 const competitionId=req.nextUrl.searchParams.get('competitionId')||'';
 if(competitionId){const competition=team.clubId?await prisma.competition.findFirst({where:{id:competitionId,clubId:team.clubId,season:team.season},select:{id:true}}):null;if(!competition)return NextResponse.json({error:'Competição não pertence ao clube e à época da equipa'},{status:400});}
 const members=await prisma.teamMembership.findMany({where:{teamId,...(scope?{athlete:{clubId:scope.clubId}}:{})},select:{athlete:{select:{id:true,name:true,jerseyNumber:true}}},orderBy:{athlete:{name:'asc'}}});
 const rows=await prisma.matchPlayerStat.findMany({where:{match:{teamId,status:'COMPLETED',...(scope?{clubId:scope.clubId}:{}),...(competitionId?{competitionId}:{})},played:true},select:{athleteId:true,starter:true,minutes:true,goals:true,assists:true,rating:true}});
 const stats=members.map(({athlete})=>{const own=rows.filter(r=>r.athleteId===athlete.id),rated=own.filter(r=>r.rating!==null);return {...athlete,games:own.length,starts:own.filter(r=>r.starter).length,minutes:own.reduce((n,r)=>n+r.minutes,0),goals:own.reduce((n,r)=>n+r.goals,0),assists:own.reduce((n,r)=>n+r.assists,0),averageRating:rated.length?Math.round(rated.reduce((n,r)=>n+(r.rating||0),0)/rated.length*10)/10:null};});
 const completedMatches=await prisma.match.findMany({where:{teamId,status:'COMPLETED',...(scope?{clubId:scope.clubId}:{}),...(competitionId?{competitionId}:{})},select:{goalsFor:true,goalsAgainst:true}});
 const summary=summarizeTeamMatchStats(completedMatches);
 return NextResponse.json({stats,summary});
}
