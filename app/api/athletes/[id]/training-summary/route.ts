import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../../../lib/db';
import {currentUser,sessionContext} from '../../../../../lib/session';
import {currentClubScope} from '../../../../../lib/tenant-context';
import { guardianCanAccessAthlete } from '../../../../../lib/guardian-access';
export async function GET(_req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const user=await currentUser();if(!user)return NextResponse.json({error:'Não autorizado'},{status:401});
 const session=await sessionContext();
 const globalAdmin=user.role==='SUPER_ADMIN'&&!session?.impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const role=scope?.role??user.role;
 const {id}=await params;
 const athlete=await prisma.athlete.findUnique({where:{id,...(scope?{clubId:scope.clubId}:{})},select:{id:true,name:true,photoDataUrl:true,memberships:{select:{teamId:true}},guardians:{select:{userId:true}}}});
 if(!athlete)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
 const teams=athlete.memberships.map(m=>m.teamId);
 const allowed=['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role)||(role==='GUARDIAN'&&guardianCanAccessAthlete(user.id,athlete.guardians))||(role==='COACH'&&await prisma.coachAssignment.count({where:{userId:user.id,teamId:{in:teams}}})>0);
 if(!allowed)return NextResponse.json({error:'Acesso negado'},{status:403});
 const isGuardian=role==='GUARDIAN';
 const matches=await prisma.match.findMany({where:{teamId:{in:teams},...(scope?{clubId:scope.clubId}:{}),status:'COMPLETED'},select:{id:true,kickoff:true,players:{where:{athleteId:id},select:{calledUp:true,played:true,starter:true,minutes:true,goals:true,assists:true}}},orderBy:{kickoff:'desc'},take:1000});
 const matchSummary={total:matches.length,calledUp:0,played:0,starter:0,substitute:0,minutes:0,goals:0,assists:0};
 for(const m of matches){const p=m.players[0];if(!p)continue;if(p.calledUp)matchSummary.calledUp++;if(p.played){matchSummary.played++;if(p.starter)matchSummary.starter++;else matchSummary.substitute++;matchSummary.minutes+=p.minutes;matchSummary.goals+=p.goals;matchSummary.assists+=p.assists}}
 const evaluations=await prisma.evaluation.findMany({where:{athleteId:id,...(scope?{team:{clubId:scope.clubId}}:{}),status:'PUBLISHED'},select:{id:true,createdAt:true,team:{select:{name:true,season:true}},scores:{select:{criterion:true,score:true}}},orderBy:{createdAt:'desc'},take:40});
 const sessions=await prisma.trainingSession.findMany({where:{teamId:{in:teams},...(scope?{clubId:scope.clubId}:{}),status:{not:'CANCELLED'},OR:[{status:'COMPLETED'},{attendance:{some:{athleteId:id,participation:{not:'UNRECORDED'}}}}]},include:{attendance:{where:{athleteId:id}}},orderBy:{startsAt:'desc'},take:1000});
 const counts:Record<string,number>={PRESENT:0,CONDITIONED:0,JUSTIFIED_ABSENCE:0,UNJUSTIFIED_ABSENCE:0,INJURED:0,EXCUSED:0,SUSPENDED:0,UNRECORDED:0};
 const volume:Record<string,{planned:number,actual:number}>={};
 let minutes=0,injuryMinutes=0;
 for(const s of sessions){
  const a=s.attendance[0],state=a?.participation||(a?.present?'PRESENT':'UNRECORDED');
  counts[state]=(counts[state]||0)+1;
  const unit=s.volumeUnit||'min',v=volume[unit]||(volume[unit]={planned:0,actual:0});
  v.planned+=s.volumeValue??s.durationMinutes;
  if(a&&['PRESENT','CONDITIONED'].includes(state)){v.actual+=a.volumeValue;minutes+=a.minutes}
  if(state==='INJURED')injuryMinutes+=s.durationMinutes;
 }
 const recorded=sessions.length-counts.UNRECORDED;
 const attended=counts.PRESENT+counts.CONDITIONED;
 return NextResponse.json({athlete:{id:athlete.id,name:athlete.name,photoDataUrl:athlete.photoDataUrl},totalSessions:sessions.length,recorded,attended,attendanceRate:recorded?Math.round(attended/recorded*1000)/10:0,counts,volume,minutes,injuryMinutes,matches:matchSummary,evaluations,history:sessions.map(s=>({id:s.id,date:s.startsAt,unit:s.volumeUnit,planned:s.volumeValue??s.durationMinutes,participation:s.attendance[0]?.participation||(s.attendance[0]?.present?'PRESENT':'UNRECORDED'),actual:s.attendance[0]?.volumeValue||0,minutes:s.attendance[0]?.minutes||0,notes:isGuardian?'':s.attendance[0]?.coachNotes||''}))});
}
