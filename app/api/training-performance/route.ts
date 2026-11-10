import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {currentUser,sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {monthlyAttendance,technicalIndicators} from '../../../lib/training-trends';
import {canPerformClubAction} from '../../../lib/club-permissions';
export async function GET(req:NextRequest){
 const user=await currentUser();
 if(!user||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const session=await sessionContext();
 const globalAdmin=user.role==='SUPER_ADMIN'&&!session?.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const role=scope?.role??user.role;
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role))return NextResponse.json({error:'Acesso negado'},{status:403});
 if(scope){const checks=await Promise.all([canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'TRAINING',action:'VIEW'}),canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'VIEW'}),canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'ATHLETES',action:'VIEW'}),canPerformClubAction({userId:user.id,clubId:scope.clubId,role:scope.role,area:'EVALUATIONS',action:'VIEW'})]);if(checks.some(value=>!value))return NextResponse.json({error:'Sem permissão para consultar indicadores técnicos e de treino'},{status:403});}
 const season=req.nextUrl.searchParams.get('season')||'';
 const teamId=req.nextUrl.searchParams.get('teamId')||'';
 const teams=await prisma.team.findMany({where:{...(scope?{clubId:scope.clubId}:{}),...(role==='COACH'?{coaches:{some:{userId:user.id}}}:{}),...(season?{season}:{})},select:{id:true,name:true,season:true},orderBy:[{season:'desc'},{name:'asc'}]});
 if(teamId&&!teams.some(t=>t.id===teamId))return NextResponse.json({error:'Equipa não autorizada'},{status:403});
 const ids=teamId?[teamId]:teams.map(t=>t.id);
 const sessions=await prisma.trainingSession.findMany({where:{teamId:{in:ids},...(scope?{clubId:scope.clubId}:{}),status:'COMPLETED'},select:{teamId:true,startsAt:true,attendance:{select:{athleteId:true,participation:true}}},orderBy:{startsAt:'asc'},take:3000});
 const athletes=await prisma.athlete.findMany({where:{...(scope?{clubId:scope.clubId}:{}),memberships:{some:{teamId:{in:ids}}}},select:{id:true,name:true,memberships:{where:{teamId:{in:ids}},select:{teamId:true}}},orderBy:{name:'asc'}});
 const evaluations=await prisma.evaluation.findMany({where:{teamId:{in:ids},...(scope?{team:{clubId:scope.clubId}}:{}),status:'PUBLISHED'},select:{athleteId:true,scores:{select:{criterion:true,score:true}}},take:2000});
 const result=athletes.map(a=>({
  athleteId:a.id,name:a.name,
  monthly:monthlyAttendance(sessions.filter(s=>a.memberships.some(m=>m.teamId===s.teamId)).flatMap(s=>s.attendance.filter(v=>v.athleteId===a.id).map(v=>({month:s.startsAt.toISOString().slice(0,7),participation:v.participation,status:'COMPLETED'})))),
  technical:technicalIndicators(evaluations.filter(e=>e.athleteId===a.id)),
 }));
 return NextResponse.json({teams,season,athletes:result});
}
