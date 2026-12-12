import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {emitTeamActivityNotification} from '../../../lib/activity-notifications';
import {enqueueActivityDeliveryMail} from '../../../lib/email/queue';
import {sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {canPerformClubAction} from '../../../lib/club-permissions';
import {writeSportsAudit} from '../../../lib/sports-audit';
import {validateAttendance} from '../../../lib/training-policy';
import {resolveTrainingDateRange} from '../../../lib/training-calendar-range';
import {summarizeAthleteTraining, type TrainingRecord} from '../../../lib/training-analytics';
async function context(){
 const session=await sessionContext();
 if(!session)return null;
 const {user,impersonator}=session;
 const globalAdmin=user.role === 'SUPER_ADMIN'&&!impersonator;
 const scope=globalAdmin?null:await currentClubScope(user.id);
 if(!globalAdmin&&!scope)return null;
 const role=globalAdmin?'ADMIN':scope!.role;
 if(!globalAdmin&&!await canPerformClubAction({userId:user.id,clubId:scope!.clubId,role,area:'TRAINING',action:'VIEW'}))return null;
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN'].includes(role))return null;
 const where={...(scope?{clubId:scope.clubId}:{}),...(role==='COACH'?{coaches:{some:{userId:user.id}}}:{}),...(role==='GUARDIAN'?{members:{some:{athlete:{guardians:{some:{userId:user.id}}}}}}:{})};
 const teams=await prisma.team.findMany({where,orderBy:[{season:'desc'},{name:'asc'}],select:{id:true,name:true,season:true,clubId:true}});
 const clubIds=[...new Set(teams.map(team=>team.clubId).filter((id):id is string=>!!id))];
 const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}):[];
 const clubNames=new Map(clubs.map(club=>[club.id,club.name]));
 const teamsWithClub=teams.map(team=>({...team,clubName:(team.clubId?clubNames.get(team.clubId):undefined)||'Clube por associar'}));
 return {user,scope,teams:teamsWithClub,ids:teams.map(t=>t.id),role};
}
function fail(error:string,status:number){return NextResponse.json({error},{status})}
class TrainingInputError extends Error {}
function mutationError(error:unknown){
 if(error instanceof TrainingInputError || error instanceof SyntaxError)return fail(error instanceof TrainingInputError?error.message:'Pedido JSON inválido.',400);
 console.error('Training mutation failed',error);
 return fail('Serviço de treinos temporariamente indisponível.',503);
}
function parseDate(value:unknown){if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value))throw new TrainingInputError('Data e hora inválidas');const d=new Date(value);if(Number.isNaN(d.getTime()))throw new TrainingInputError('Data inválida');return d}
function fields(b:any){
 const teamId=typeof b?.teamId==='string'?b.teamId:'';
 const startsAt=parseDate(b?.startsAt);
 const durationMinutes=Number(b?.durationMinutes);
 if(!teamId||!Number.isInteger(durationMinutes)||durationMinutes<1||durationMinutes>360)throw new TrainingInputError('Equipa ou duração inválida');
 const location=typeof b.location==='string'?b.location.trim():'';
 const objectives=typeof b.objectives==='string'?b.objectives.trim():'';
 if(location.length>160||objectives.length>3000)throw new TrainingInputError('Texto demasiado longo');
 const equipment=typeof b.equipment==='string'?b.equipment.trim():'';
 const volumeUnit=typeof b.volumeUnit==='string'?b.volumeUnit.trim(): 'min';
 const volumeValue=b.volumeValue===null||b.volumeValue===''||b.volumeValue===undefined?null:Number(b.volumeValue);
 if(equipment.length>3000||!['min','km','m','repetições','unidades'].includes(volumeUnit)||volumeValue!==null&&(!Number.isFinite(volumeValue)||volumeValue<0||volumeValue>100000))throw new TrainingInputError('Material ou volume inválido');
 const planningCycleId=typeof b.planningCycleId==='string'&&b.planningCycleId?b.planningCycleId:null;
 const status=['PLANNED','COMPLETED','CANCELLED'].includes(b.status)?b.status:'PLANNED';
 return {teamId,startsAt,durationMinutes,location:location||null,objectives:objectives||null,equipment:equipment||null,volumeUnit,volumeValue,status,planningCycleId};
}
async function validateTrainingCycle(teamId:string,cycleId:string|null,startsAt:Date):Promise<string|null>{
 if(!cycleId)return null;
 const [team,cycle]=await Promise.all([
  prisma.team.findUnique({where:{id:teamId},select:{clubId:true}}),
  prisma.planningCycle.findUnique({where:{id:cycleId},select:{teamId:true,clubId:true,kind:true,startsAt:true,endsAt:true}})
 ]);
 if(!team||!cycle||!team.clubId||cycle.teamId!==teamId||cycle.clubId!==team.clubId||cycle.kind!=='MICRO')return 'Microciclo não pertence à equipa e ao clube';
 const date=new Date(Date.UTC(startsAt.getUTCFullYear(),startsAt.getUTCMonth(),startsAt.getUTCDate()));
 if(date<cycle.startsAt||date>cycle.endsAt)return 'Treino fora das datas do microciclo';
 return null;
}
export async function GET(req:NextRequest){
 try {
 const ctx=await context();if(!ctx)return fail('Acesso negado',403);
 const teamId=req.nextUrl.searchParams.get('teamId')||'';
 if(teamId&&!ctx.ids.includes(teamId))return fail('Equipa não autorizada',403);
 const month=req.nextUrl.searchParams.get('month')||new Date().toISOString().slice(0,7);
 const dateRange=resolveTrainingDateRange(month,req.nextUrl.searchParams.get('from'),req.nextUrl.searchParams.get('to'));
 if(!dateRange.range)return fail(dateRange.error,400);
 const {from,to}=dateRange.range;
 const guardianAthleteIds=ctx.role==='GUARDIAN'
  ? (await prisma.guardianLink.findMany({where:{userId:ctx.user.id,athlete:{...(ctx.scope?{clubId:ctx.scope.clubId}:{}),memberships:{some:{teamId:{in:ctx.ids}}}}},select:{athleteId:true}})).map(link=>link.athleteId)
  : null;
 const sessions=await prisma.trainingSession.findMany({where:{...(ctx.scope?{clubId:ctx.scope.clubId}:{}),teamId:teamId||{in:ctx.ids},startsAt:{gte:from,lt:to}},include:{attendance:ctx.role==='GUARDIAN'?{where:{athleteId:{in:guardianAthleteIds||[]}}}:true},orderBy:{startsAt:'asc'},take:500});
 const games=await prisma.match.findMany({where:{...(ctx.scope?{clubId:ctx.scope.clubId}:{}),teamId:teamId||{in:ctx.ids},kickoff:{gte:from,lt:to}},select:{id:true,teamId:true,kickoff:true,opponent:true,status:true,isHome:true},orderBy:{kickoff:'asc'},take:500});
 const athletes=await prisma.athlete.findMany({where:{...(ctx.scope?{clubId:ctx.scope.clubId}:{}),...(guardianAthleteIds?{id:{in:guardianAthleteIds}}:{}),memberships:{some:{teamId:{in:ctx.ids}}}},select:{id:true,name:true,jerseyNumber:true,memberships:{select:{teamId:true}}},orderBy:{name:'asc'}});
 const analytics = athletes.map(athlete => ({...summarizeAthleteTraining(athlete.id, sessions.filter(session => athlete.memberships.some(m => m.teamId === session.teamId)) as TrainingRecord[]), name: athlete.name, teamIds: athlete.memberships.map(m => m.teamId)}));
 const creatableTeamIds = ctx.role === 'GUARDIAN' ? [] : await Promise.all(ctx.teams.filter(team => !ctx.scope || team.clubId === ctx.scope.clubId).map(async team => !ctx.scope || await canPerformClubAction({userId:ctx.user.id,clubId:ctx.scope.clubId,role:ctx.role,area:'TRAINING',action:'CREATE',teamId:team.id}) ? team.id : null)).then(ids => ids.filter((id): id is string => !!id));
 const visibleSessions = ctx.role === 'GUARDIAN' ? sessions.map(session => ({ id: session.id, teamId: session.teamId, startsAt: session.startsAt, durationMinutes: session.durationMinutes, location: session.location, status: session.status, planningCycleId: session.planningCycleId })) : sessions;
 return NextResponse.json({teams:ctx.teams,sessions:visibleSessions,games,athletes,analytics,creatableTeamIds});
 } catch(e) {
  console.error('Failed to load trainings',e);
  return fail('Não foi possível carregar os treinos. Verificar a configuração e as migrações da base de dados.',500);
 }
}
export async function POST(req:NextRequest){
 try{
 const ctx=await context();if(!ctx)return fail('Acesso negado',403);if(ctx.role==='GUARDIAN')return fail('Acesso apenas de leitura',403);const b=await req.json();const data=fields(b);if(!ctx.ids.includes(data.teamId))return fail('Equipa não autorizada',403);if(ctx.scope&&!await canPerformClubAction({userId:ctx.user.id,clubId:ctx.scope.clubId,role:ctx.role,area:'TRAINING',action:'CREATE',teamId:data.teamId}))return fail('Sem permissão para criar treinos',403);
 const planningError=await validateTrainingCycle(data.teamId,data.planningCycleId,data.startsAt);if(planningError)return fail(planningError,400);
 const session=await prisma.$transaction(async tx=>{
  const created=await tx.trainingSession.create({data:{...data,...(ctx.scope?{clubId:ctx.scope.clubId}:{})}});
  await writeSportsAudit(tx,{clubId:created.clubId??ctx.scope?.clubId??null,actorId:ctx.user.id,entityType:'TRAINING_SESSION',entityId:created.id,action:'CREATED',after:{teamId:created.teamId,startsAt:created.startsAt,durationMinutes:created.durationMinutes,location:created.location,status:created.status},metadata:{planningCycleId:created.planningCycleId}});
  return created;
 });return NextResponse.json({session},{status:201});
 }catch(e){return mutationError(e)}
}
export async function PATCH(req:NextRequest){
 try{
 const ctx=await context();if(!ctx)return fail('Acesso negado',403);if(ctx.role==='GUARDIAN')return fail('Acesso apenas de leitura',403);
 const b=await req.json(),id=typeof b?.id==='string'?b.id:'';
 const old=id?await prisma.trainingSession.findUnique({where:{id}}):null;
 if(!old)return fail('Treino não encontrado',404);
 if(!ctx.ids.includes(old.teamId)||(ctx.scope&&old.clubId!==ctx.scope.clubId))return fail('Equipa não autorizada',403);
 if(ctx.scope&&!await canPerformClubAction({userId:ctx.user.id,clubId:ctx.scope.clubId,role:ctx.role,area:'TRAINING',action:'UPDATE',teamId:old.teamId}))return fail('Sem permissão para editar treinos',403);
 if(b.action==='attendance'){
  const athleteId=typeof b.athleteId==='string'?b.athleteId:'';
  const membership=await prisma.teamMembership.findUnique({where:{teamId_athleteId:{teamId:old.teamId,athleteId}}});
  if(!membership||(ctx.scope&&!(await prisma.athlete.findFirst({where:{id:athleteId,clubId:ctx.scope.clubId},select:{id:true}}))))return fail('Atleta não pertence a este escalão',400);
  const participation=typeof b.participation==='string'?b.participation:(b.present?'PRESENT':'UNRECORDED');
  const present=['PRESENT','CONDITIONED'].includes(participation);
  const minutes=Number(b.minutes??0);
  const volumeValue=Number(b.volumeValue??0);
  const validationError=validateAttendance({participation,minutes,volumeValue,durationMinutes:old.durationMinutes,volumeUnit:old.volumeUnit});
  if(validationError)return fail(validationError,400);
  const coachNotes=typeof b.coachNotes==='string'?b.coachNotes.trim():'';
  if(coachNotes.length>2000)return fail('Notas demasiado longas',400);
  const attendance=await prisma.$transaction(async tx=>{
   const previous=await tx.trainingAttendance.findUnique({where:{trainingId_athleteId:{trainingId:id,athleteId}}});
   const saved=await tx.trainingAttendance.upsert({where:{trainingId_athleteId:{trainingId:id,athleteId}},create:{trainingId:id,athleteId,present,participation,minutes,volumeValue,coachNotes:coachNotes||null,updatedById:ctx.user.id},update:{present,participation,minutes,volumeValue,coachNotes:coachNotes||null,updatedById:ctx.user.id}});
   await writeSportsAudit(tx,{clubId:old.clubId??ctx.scope?.clubId??null,actorId:ctx.user.id,entityType:'TRAINING_ATTENDANCE',entityId:`${id}:${athleteId}`,action:previous?'UPDATED':'CREATED',before:previous?{participation:previous.participation,minutes:previous.minutes,volumeValue:previous.volumeValue,present:previous.present}:null,after:{participation:saved.participation,minutes:saved.minutes,volumeValue:saved.volumeValue,present:saved.present},metadata:{trainingId:id,athleteId}});
   return saved;
  });
  return NextResponse.json({attendance});
 }
 const data=fields({...b,teamId:old.teamId,planningCycleId:b?.planningCycleId===undefined?old.planningCycleId:b.planningCycleId});
 const planningError=await validateTrainingCycle(old.teamId,data.planningCycleId,data.startsAt);if(planningError)return fail(planningError,400);
 const relevantChange =
  old.startsAt.getTime() !== data.startsAt.getTime() ||
  old.location !== data.location ||
  old.status !== data.status;
 const activityDeliveryIds: string[] = [];
 const session=await prisma.$transaction(async tx=>{
  const saved=await tx.trainingSession.update({where:{id},data});
  await writeSportsAudit(tx,{clubId:saved.clubId??ctx.scope?.clubId??null,actorId:ctx.user.id,entityType:'TRAINING_SESSION',entityId:id,action:'UPDATED',before:{startsAt:old.startsAt,durationMinutes:old.durationMinutes,location:old.location,status:old.status,planningCycleId:old.planningCycleId},after:{startsAt:saved.startsAt,durationMinutes:saved.durationMinutes,location:saved.location,status:saved.status,planningCycleId:saved.planningCycleId},metadata:{changedFields:Object.keys(data)}});
  if(relevantChange){
   const emitted=await emitTeamActivityNotification(tx,{
    clubId:old.clubId,
    teamId:old.teamId,
    sourceType:'TRAINING',
    sourceId:id,
    eventKey:'training-changed:'+id+':'+old.updatedAt.getTime(),
    type:'TRAINING_CHANGED',
    title:old.status!=='CANCELLED'&&data.status==='CANCELLED'?'Treino cancelado':'Alteração num treino',
    body:'Um treino da tua equipa foi alterado ou cancelado. Consulta o calendário para ver os detalhes.',
    href:'/treinos',
    includeCoaches:true,
   });
   activityDeliveryIds.push(...emitted.emailDeliveryIds);
  }
  return saved;
 });
 await Promise.all(activityDeliveryIds.map(enqueueActivityDeliveryMail));
 return NextResponse.json({session});
 }catch(e){return mutationError(e)}
}
export async function DELETE(req:NextRequest){
 try {
 const ctx=await context();if(!ctx)return fail('Acesso negado',403);if(ctx.role==='GUARDIAN')return fail('Acesso apenas de leitura',403);
 const b=await req.json().catch(()=>null),id=typeof b?.id==='string'?b.id:'';
 const old=id?await prisma.trainingSession.findUnique({where:{id}}):null;
 if(!old)return fail('Treino não encontrado',404);
 if(!ctx.ids.includes(old.teamId)||(ctx.scope&&old.clubId!==ctx.scope.clubId))return fail('Equipa não autorizada',403);
 if(ctx.scope&&!await canPerformClubAction({userId:ctx.user.id,clubId:ctx.scope.clubId,role:ctx.role,area:'TRAINING',action:'DELETE',teamId:old.teamId}))return fail('Sem permissão para eliminar treinos',403);
 const deleted=await prisma.$transaction(async tx=>{
  const current=await tx.trainingSession.findFirst({
   where:{id,teamId:old.teamId,...(ctx.scope?{clubId:ctx.scope.clubId}:{})},
   select:{id:true,teamId:true,clubId:true,startsAt:true,durationMinutes:true,location:true,objectives:true,equipment:true,status:true,planningCycleId:true},
  });
  if(!current)return {status:'NOT_FOUND' as const};
  const attendanceCount=await tx.trainingAttendance.count({where:{trainingId:id}});
  if(attendanceCount>0){
   await writeSportsAudit(tx,{clubId:current.clubId,actorId:ctx.user.id,entityType:'TRAINING_SESSION',entityId:id,action:'DELETE_BLOCKED',before:current,metadata:{reason:'HAS_ATTENDANCE',attendanceCount}});
   return {status:'IN_USE' as const,attendanceCount};
  }
  await tx.trainingSession.delete({where:{id}});
  await writeSportsAudit(tx,{clubId:current.clubId,actorId:ctx.user.id,entityType:'TRAINING_SESSION',entityId:id,action:'DELETED',before:current,metadata:{attendanceCount}});
  return {status:'DELETED' as const};
 });
 if(deleted.status==='NOT_FOUND')return fail('Treino não encontrado',404);
 if(deleted.status==='IN_USE')return NextResponse.json({error:'O treino tem presenças registadas e não pode ser eliminado. Cancela o treino para preservar o histórico.',attendanceCount:deleted.attendanceCount},{status:409});
 return NextResponse.json({ok:true});
 } catch(e) { console.error('Failed to delete training',e); return fail('Não foi possível eliminar o treino.',500); }
}
