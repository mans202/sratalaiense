import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {currentUser,sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {canPerformClubAction} from '../../../lib/club-permissions';
import {summarizeAthleteSeasonStats, summarizeTeamMatchStats} from '../../../lib/match-summary';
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
 const [members,rows]=await Promise.all([
  prisma.teamMembership.findMany({where:{teamId,...(scope?{athlete:{clubId:scope.clubId}}:{})},select:{athlete:{select:{id:true,name:true,jerseyNumber:true}}},orderBy:{athlete:{name:'asc'}}}),
  prisma.matchPlayerStat.findMany({where:{match:{teamId,status:'COMPLETED',sheetStatus:'CLOSED',archivedAt:null,...(scope?{clubId:scope.clubId}:{}),...(competitionId?{competitionId}:{})},played:true},select:{athleteId:true,starter:true,minutes:true,goals:true,goalsConceded:true,assists:true,rating:true,athlete:{select:{id:true,name:true,jerseyNumber:true}}}}),
 ]);
 const stats=summarizeAthleteSeasonStats(members.map(({athlete})=>athlete),rows);
 const completedMatches=await prisma.match.findMany({where:{teamId,status:'COMPLETED',sheetStatus:'CLOSED',archivedAt:null,goalsFor:{not:null},goalsAgainst:{not:null},...(scope?{clubId:scope.clubId}:{}),...(competitionId?{competitionId}:{})},select:{id:true,kickoff:true,opponent:true,isHome:true,goalsFor:true,goalsAgainst:true},orderBy:{kickoff:'asc'}});
 const validResults=completedMatches.filter(match=>Number.isInteger(match.goalsFor)&&Number.isInteger(match.goalsAgainst));
 const summary=summarizeTeamMatchStats(validResults);
 return NextResponse.json({stats,summary,results:validResults});
}
