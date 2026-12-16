import {NextRequest,NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {prisma} from '../../../lib/db';
import {emitTeamActivityNotification} from '../../../lib/activity-notifications';
import {enqueueActivityDeliveryMail} from '../../../lib/email/queue';
import {runBestEffortSideEffect} from '../../../lib/notification-delivery-resilience';
import {Prisma} from '@prisma/client';
import {currentUser,sessionContext} from '../../../lib/session';
import {currentClubScope} from '../../../lib/tenant-context';
import {canPerformClubAction} from '../../../lib/club-permissions';
import {parseMatch,parseMatchPlayer,maxStartersForGameFormat} from '../../../lib/match-validation';
import {financeOriginAllowed} from '../../../lib/finance-origin';
import {writeSportsAudit} from '../../../lib/sports-audit';
import {canCallUpFromAnotherTeam,canCoachAccessSourceTeam} from '../../../lib/v055-policies';
import {parseServerPagination,serverPaginationMetadata} from '../../../lib/server-pagination';
import {validateMatchStatusTransition} from '../../../lib/match-workflow';
import {canManagePostMatchAnalysis} from '../../../lib/match-access-policy';
import {canManageMatchArchive,canReopenMatchSheet,isMatchSheetWritable,isOperationalMatchStatus,validateMatchLifecycleAction} from '../../../lib/match-sheet-policy';

/** Authorization never depends on the multi-club rollout flag. */
async function secureClubScope(userId:string){
 const session=await sessionContext();
 if(!session||session.user.id!==userId)return {allowed:false,scope:null};
 if(session.user.role === 'SUPER_ADMIN'&&!session.impersonator)return {allowed:true,scope:null};
 const scope=await currentClubScope(userId);
 return {allowed:!!scope,scope};
}
async function access(teamId:string,write:boolean){
 const user=await currentUser();if(!user)return false;
 const {scope,allowed}=await secureClubScope(user.id);
 if(!allowed)return false;
 const role=scope?.role??user.role;
 if(scope&&!await canPerformClubAction({userId:user.id,clubId:scope.clubId,role,area:'MATCHES',action:write?'UPDATE':'VIEW',teamId}))return false;
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role))return false;
 if(scope){
  const team=await prisma.team.findUnique({where:{id:teamId,clubId:scope.clubId},select:{id:true}});
  if(!team)return false;
 }
 if(['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role))return true;
 return !!(await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId,userId:user.id}}}));
}
async function resolveMatchReferences(data:any,team:{id:string;clubId:string|null;season:string;gameFormat?:string|null},existing?:{competitionId:string|null;roundId:string|null;venueId:string|null;opponentClubId?:string|null;competition:string|null;round:string|null;venue:string|null;durationMinutes:number|null;ownGoalsFor:number}) {
 const competitionId=data.competitionId===undefined?(existing?.competitionId??null):data.competitionId;
 let roundId=data.roundId===undefined?(existing?.roundId??null):data.roundId;
 const venueId=data.venueId===undefined?(existing?.venueId??null):data.venueId;
 if(data.competitionId!==undefined&&data.competitionId!==existing?.competitionId&&data.roundId===undefined)roundId=null;
 if(roundId&&!competitionId)throw Error('Uma jornada tem de pertencer a uma competição.');
 if((competitionId||roundId||venueId)&&!team.clubId)throw Error('A equipa tem de estar associada a um clube para usar competições e locais.');
 let competitionName=data.competition===undefined?(existing?.competition??null):data.competition,roundName=data.round===undefined?(existing?.round??null):data.round,venueName=data.venue===undefined?(existing?.venue??null):data.venue;

 if(competitionId){const item=await prisma.competition.findFirst({where:{id:competitionId,clubId:team.clubId!},select:{id:true,name:true,season:true,isActive:true,gameFormat:true}});if(!item)throw Error('Competição não pertence ao clube da equipa.');if(!item.isActive&&competitionId!==existing?.competitionId)throw Error('A competição está arquivada e não pode receber novos jogos.');if(item.season!==team.season)throw Error('A competição tem de pertencer à época da equipa.');if(team.gameFormat&&item.gameFormat&&team.gameFormat!==item.gameFormat)throw Error('O formato da competição ('+item.gameFormat+') é diferente do formato definido para a equipa ('+team.gameFormat+'). Corrige a configuração antes de criar o jogo.');competitionName=item.name;}
 if(roundId){const item=await prisma.competitionRound.findFirst({where:{id:roundId,competitionId,clubId:team.clubId!},select:{id:true,name:true}});if(!item)throw Error('Jornada não pertence à competição selecionada.');roundName=item.name;}
 if(venueId){const item=await prisma.venue.findFirst({where:{id:venueId,clubId:team.clubId!},select:{id:true,name:true,opponentClubId:true}});if(!item)throw Error('Local não pertence ao clube da equipa.');if(item.opponentClubId&&item.opponentClubId!==data.opponentClubId)throw Error('O recinto selecionado pertence a outro clube adversário.');venueName=item.name;}
 return {...data,competitionId,roundId,venueId,competition:competitionName,round:roundName,venue:venueName,durationMinutes:data.durationMinutes===null?null:data.durationMinutes??existing?.durationMinutes??null,ownGoalsFor:data.ownGoalsFor??existing?.ownGoalsFor??0,clubId:team.clubId};
}
export async function GET(req:NextRequest){
 const user=await currentUser();if(!user)return NextResponse.json({error:'Acesso negado'},{status:403});
 const {scope,allowed}=await secureClubScope(user.id);
 if(!allowed)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const role=scope?.role??user.role;
 if(scope&&!await canPerformClubAction({userId:user.id,clubId:scope.clubId,role,area:'MATCHES',action:'VIEW'}))return NextResponse.json({error:'Acesso negado'},{status:403});
 if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(role))return NextResponse.json({error:'Acesso negado'},{status:403});

 const params=req.nextUrl.searchParams;
 const teamId=params.get('teamId')||'';
 const q=(params.get('q')||'').trim().slice(0,120);
 const status=params.get('status')||'';
 const allowedStatuses=['SCHEDULED','COMPLETED','POSTPONED','CANCELLED'];
 if(status&&!allowedStatuses.includes(status))return NextResponse.json({error:'Filtro de estado inválido'},{status:400});
 const parseFilterDate=(value:string|null):Date|null=>{
  if(!value)return null;
  const date=new Date(value);
  return Number.isFinite(date.getTime())?date:null;
 };
 const from=parseFilterDate(params.get('from')),to=parseFilterDate(params.get('to'));
 if((params.has('from')&&!from)||(params.has('to')&&!to)||(from&&to&&from>to))return NextResponse.json({error:'Intervalo de datas inválido'},{status:400});
 const matchId=params.get('matchId')||'';
 const competitionId=params.get('competitionId')||'';
 const competitionIds=(params.get('competitionIds')||'').split(',').map(value=>value.trim()).filter(Boolean).slice(0,100);
 const roundId=params.get('roundId')||'';
 const {page,pageSize,skip}=parseServerPagination(params,{defaultPageSize:25,maxPageSize:100});
 const archivedParams=new URLSearchParams({
  page:params.get('archivedPage')||'1',
  pageSize:params.get('archivedPageSize')||'10',
 });
 const archivedPagination=parseServerPagination(archivedParams,{defaultPageSize:10,maxPageSize:50});
 const sortValue=params.get('sort')||'kickoff';
 const sort=['kickoff','opponent','createdAt','status'].includes(sortValue)?sortValue:'kickoff';
 const direction=params.get('order')==='asc'?'asc':'desc';
 const orderBy=[{[sort]:direction},{id:'asc'}] as Prisma.MatchOrderByWithRelationInput[];

 const teams=await prisma.team.findMany({
  where:{...(scope?{clubId:scope.clubId}:{}),...(role==='COACH'?{coaches:{some:{userId:user.id}}}:{})},
  orderBy:[{season:'desc'},{name:'asc'},{id:'asc'}],take:200,
 });
 const clubIds=[...new Set(teams.map(team=>team.clubId).filter((id):id is string=>!!id))];
 const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true,logoUrl:true}}):[];
 const clubsById=new Map(clubs.map(club=>[club.id,club]));
 const teamsWithClub=teams.map(team=>{const club=team.clubId?clubsById.get(team.clubId):undefined;return {...team,clubName:club?.name||'Clube por associar',clubLogoUrl:club?.logoUrl||null};});
 const allowedTeamIds=teams.map(t=>t.id);
 if(teamId&&!allowedTeamIds.includes(teamId))return NextResponse.json({error:'Equipa não autorizada'},{status:403});
 const selectedTeam=teamId?teams.find(team=>team.id===teamId):null;
 const crossTeamSelection=!!selectedTeam&&['COACH','COORDINATOR'].includes(role)&&!!selectedTeam.clubId;
 const athleteWhere:Prisma.AthleteWhereInput=crossTeamSelection
  ? {clubId:selectedTeam!.clubId,isActive:true,memberships:{some:{team:{clubId:selectedTeam!.clubId}}}}
  : {isActive:true,...(scope?{clubId:scope.clubId}:{}),memberships:{some:{teamId:{in:allowedTeamIds}}}};
 const [athletes]=await Promise.all([
  prisma.athlete.findMany({
   where:athleteWhere,
   select:{id:true,name:true,fullName:true,displayName:true,jerseyNumber:true,isActive:true,memberships:{where:crossTeamSelection?{team:{clubId:selectedTeam!.clubId}}:{teamId:{in:allowedTeamIds}},select:{teamId:true,team:{select:{id:true,name:true,season:true,clubId:true}}}}},
   orderBy:[{name:'asc'},{id:'asc'}],take:500,
  }),
 ]);
 const competitionFilter=competitionIds.length?{in:competitionIds}:competitionId||undefined;
 const baseWhere:Prisma.MatchWhereInput={
  ...(scope?{clubId:scope.clubId}:{}),
  teamId:teamId||{in:allowedTeamIds},
  ...(matchId?{id:matchId}:{}),
  ...(competitionFilter?{competitionId:competitionFilter}:{}),
  ...(roundId?{roundId}:{}),
  ...(status?{status:status as any}:{}),
  ...(q?{OR:[
   {opponent:{contains:q,mode:'insensitive'}},
   {competition:{contains:q,mode:'insensitive'}},
   {round:{contains:q,mode:'insensitive'}},
   {venue:{contains:q,mode:'insensitive'}},
   {team:{name:{contains:q,mode:'insensitive'}}},
  ]}:{}),
  ...(from||to?{kickoff:{...(from?{gte:from}:{}),...(to?{lte:to}:{})}}:{}),
 };
 const matchWhere:Prisma.MatchWhereInput={...baseWhere,archivedAt:null};
 const [matches,totalMatches]=await Promise.all([
  prisma.match.findMany({
   where:matchWhere,skip,take:pageSize,include:{opponentClub:{select:{id:true,name:true,logoDataUrl:true,isActive:true}},team:{select:{id:true,name:true,season:true,gameFormat:true}},players:{include:{athlete:{select:{id:true,name:true,fullName:true,displayName:true,jerseyNumber:true}},sourceTeam:{select:{id:true,name:true,season:true,clubId:true}}}}},
   orderBy,
  }),
  prisma.match.count({where:matchWhere}),
 ]);
 const canViewCollectiveReport=canManagePostMatchAnalysis(role);
 const canUpdateLifecycle=scope
  ? await canPerformClubAction({userId:user.id,clubId:scope.clubId,role,area:'MATCHES',action:'UPDATE'})
  : role==='SUPER_ADMIN';
 const canManageArchive=canManageMatchArchive(role)&&(scope
  ? role==='COACH' || await canPerformClubAction({userId:user.id,clubId:scope.clubId,role,area:'MATCHES',action:'DELETE'})
  : role==='SUPER_ADMIN');
 const archivedWhere:Prisma.MatchWhereInput={...baseWhere,archivedAt:{not:null}};
 const [archivedMatches,totalArchived]=canManageArchive?await Promise.all([
  prisma.match.findMany({
   where:archivedWhere,skip:archivedPagination.skip,take:archivedPagination.pageSize,
   include:{opponentClub:{select:{id:true,name:true,logoDataUrl:true,isActive:true}},team:{select:{id:true,name:true,season:true}},players:{include:{athlete:{select:{id:true,name:true,jerseyNumber:true}},sourceTeam:{select:{id:true,name:true,season:true,clubId:true}}}}},
   orderBy:[{archivedAt:'desc'},{id:'asc'}],
  }),
  prisma.match.count({where:archivedWhere}),
 ]):[[],0];
 const visibleMatches=matches.map(match=>canViewCollectiveReport
  ? {...match,canManageReport:true}
  : {...match,collectiveReport:null,materialChecklist:null,strategy:null,canManageReport:false});
 const visibleArchivedMatches=archivedMatches.map(match=>canViewCollectiveReport
  ? {...match,canManageReport:true}
  : {...match,collectiveReport:null,materialChecklist:null,strategy:null,canManageReport:false});
 return NextResponse.json({
  matches:visibleMatches,archivedMatches:visibleArchivedMatches,teams:teamsWithClub,athletes,
  pagination:serverPaginationMetadata(page,pageSize,totalMatches),
  archivedPagination:serverPaginationMetadata(archivedPagination.page,archivedPagination.pageSize,totalArchived),
  lifecyclePermissions:{close:canUpdateLifecycle,reopen:canUpdateLifecycle&&canReopenMatchSheet(role),archive:canManageArchive,restore:canManageArchive},
 });
}
export async function POST(req:NextRequest){
 try{
  if(!financeOriginAllowed(req))return NextResponse.json({error:'Origem não autorizada'},{status:403});
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'JSON obrigatório'},{status:415});
  const user=await currentUser();if(!user)return NextResponse.json({error:'Acesso negado'},{status:403});
  const {scope,allowed}=await secureClubScope(user.id);
  if(!allowed)return NextResponse.json({error:'Clube não autorizado'},{status:403});
  const b=await req.json();const data=parseMatch(b);
  if(!isOperationalMatchStatus(data.status))return NextResponse.json({error:'Os estados Adiado e Cancelado são apenas históricos. Arquiva o jogo em vez de criar um novo estado.'},{status:400});
  if(!await access(data.teamId,true))return NextResponse.json({error:'Acesso negado'},{status:403});
  const team=await prisma.team.findUnique({where:{id:data.teamId,...(scope?{clubId:scope.clubId}:{})},select:{id:true,clubId:true,season:true,gameFormat:true}});
  if(!team)return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  const clubId=typeof b.opponentClubId==='string'?b.opponentClubId:null;
  if(clubId){const club=await prisma.opponentClub.findUnique({where:{id:clubId}});if(!club||!club.isActive||(team.clubId&&club.clubId!==team.clubId))return NextResponse.json({error:'Clube adversário inválido ou inativo'},{status:400});data.opponent=club.name;}
  const matchData=await resolveMatchReferences({...data,opponentClubId:clubId},team);
  if(clubId)Object.assign(matchData,{opponentClubId:clubId});
  const match=await prisma.$transaction(async tx=>{
   const created=await tx.match.create({data:matchData});
   await writeSportsAudit(tx,{clubId:created.clubId??team.clubId,actorId:user.id,entityType:'MATCH',entityId:created.id,action:'CREATED',after:{teamId:created.teamId,competitionId:created.competitionId,opponent:created.opponent,kickoff:created.kickoff,status:created.status,venue:created.venue}});
   return created;
  });
  return NextResponse.json({match},{status:201});
 }catch(e){console.error('[api/matches] POST failed',e);const message=e instanceof Error?e.message:'Dados inválidos';const transient=/Transaction API error|Transaction not found|P2028/i.test(message);return NextResponse.json({error:message},{status:transient?503:400})}
}
export async function PATCH(req:NextRequest){
 try{
  if(!financeOriginAllowed(req))return NextResponse.json({error:'Origem não autorizada'},{status:403});
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'JSON obrigatório'},{status:415});
  const user=await currentUser();if(!user)return NextResponse.json({error:'Acesso negado'},{status:403});
  const {scope,allowed}=await secureClubScope(user.id);
  if(!allowed)return NextResponse.json({error:'Clube não autorizado'},{status:403});
  const b=await req.json();const id=typeof b.id==='string'?b.id:'';
  const old=id?await prisma.match.findUnique({where:{id}}):null;
  if(!old||(scope&&old.clubId!==scope.clubId))return NextResponse.json({error:'Jogo não encontrado'},{status:404});
  if(!await access(old.teamId,true))return NextResponse.json({error:'Acesso negado'},{status:403});
  const role=scope?.role??user.role;
  if(['closeSheet','reopenSheet','archive','restore'].includes(String(b.action))){
   const action=b.action as 'closeSheet'|'reopenSheet'|'archive'|'restore';
   if((action==='archive'||action==='restore')&&scope&&role!=='COACH'&&!await canPerformClubAction({userId:user.id,clubId:scope.clubId,role,area:'MATCHES',action:'DELETE',teamId:old.teamId}))
    return NextResponse.json({error:'Sem permissão para arquivar ou recuperar jogos.'},{status:403});
   const validation=validateMatchLifecycleAction({action,sheetStatus:old.sheetStatus,archivedAt:old.archivedAt,role,reason:b.reason});
   if(validation)return NextResponse.json({error:validation},{status:validation.toLowerCase().includes('permissão')?403:409});
   const reason=typeof b.reason==='string'?b.reason.trim():'';
   const auditAction={closeSheet:'SHEET_CLOSED',reopenSheet:'SHEET_REOPENED',archive:'MATCH_ARCHIVED',restore:'MATCH_RESTORED'}[action];
   const result=await prisma.$transaction(async tx=>{
    const locked=await tx.$queryRaw<Array<{sheetStatus:string;archivedAt:Date|null}>>`SELECT "sheetStatus","archivedAt" FROM "Match" WHERE "id"=${id} FOR UPDATE`;
    const state=locked[0];
    if(!state)return {error:'Jogo não encontrado',status:404};
    const currentReason=validateMatchLifecycleAction({action,sheetStatus:state.sheetStatus,archivedAt:state.archivedAt,role,reason});
    if(currentReason)return {error:currentReason,status:409};
    const data=action==='closeSheet'?{sheetStatus:'CLOSED' as const}
     :action==='reopenSheet'?{sheetStatus:'OPEN' as const}
     :action==='archive'?{sheetStatus:'CLOSED' as const,archivedAt:new Date()}
     :{archivedAt:null};
    const updated=await tx.match.update({where:{id},data});
    await writeSportsAudit(tx,{clubId:old.clubId,actorId:user.id,entityType:'MATCH_LIFECYCLE',entityId:id,action:auditAction,before:{sheetStatus:state.sheetStatus,archivedAt:state.archivedAt},after:{sheetStatus:updated.sheetStatus,archivedAt:updated.archivedAt},metadata:{reason,opponent:old.opponent,teamId:old.teamId}});
    return {match:updated};
   });
   if('error' in result)return NextResponse.json({error:result.error},{status:result.status});
   return NextResponse.json(result);
  }
  if(!isMatchSheetWritable(old.sheetStatus,old.archivedAt))
   return NextResponse.json({error:old.archivedAt?'O jogo está arquivado. Recupera-o antes de editar.':'A ficha está fechada. Reabre-a com autorização antes de editar.'},{status:409});
  if(b.action==='strategy'){
   if(old.status==='COMPLETED'||old.status==='CANCELLED')return NextResponse.json({error:'Não é possível alterar a estratégia de um jogo terminado ou cancelado'},{status:409});
   if(!financeOriginAllowed(req))return NextResponse.json({error:'Origem não autorizada'},{status:403});
   if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'JSON obrigatório'},{status:415});
   const role=scope?.role??user.role;
   if(!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','COACH'].includes(role))return NextResponse.json({error:'Sem permissão para editar a estratégia deste jogo'},{status:403});
   const {validateMatchStrategy}=await import('../../../lib/match-strategy');
   const team=await prisma.team.findUnique({where:{id:old.teamId,...(scope?{clubId:scope.clubId}:{})},select:{id:true,clubId:true,gameFormat:true}});
   if(!team)return NextResponse.json({error:'Equipa não encontrada'},{status:404});
   const competitionRules=old.competitionId?await prisma.competition.findFirst({where:{id:old.competitionId,clubId:old.clubId??undefined},select:{gameFormat:true}}):null;
   if(team.gameFormat&&competitionRules?.gameFormat&&team.gameFormat!==competitionRules.gameFormat)return NextResponse.json({error:'O formato da competição não corresponde ao formato da equipa.'},{status:409});
   const maxStarters=maxStartersForGameFormat(team.gameFormat)??maxStartersForGameFormat(competitionRules?.gameFormat)??11;
   const validation=validateMatchStrategy(b.strategy,maxStarters,(team.gameFormat||competitionRules?.gameFormat||'F11') as 'F5'|'F7'|'F11');
   if(validation)return NextResponse.json({error:validation},{status:400});
   const modelId=b.strategy.tacticalGameModelId;
   if(modelId){
    if(!team.clubId)return NextResponse.json({error:'A equipa ainda não está associada a um clube'},{status:400});
    const model=await prisma.tacticalGameModel.findFirst({where:{id:modelId,clubId:team.clubId,isActive:true,OR:[{teamId:old.teamId},{teamId:null}]},select:{id:true}});
    if(!model)return NextResponse.json({error:'O modelo de jogo não pertence ao clube da equipa ou está arquivado'},{status:400});
   }
   const athleteIds=[...new Set([
    ...(b.strategy.positions as {athleteId:string}[]).map(position=>position.athleteId),
    ...(b.strategy.calledUpAthleteIds as string[]),
    ...(b.strategy.startingAthleteIds as string[]),
   ])];
   const strategyRole=(scope?.role??user.role) as import('../../../lib/v055-policies').V055Role;
   if(athleteIds.length){
    const [members,athletesInClub,otherMemberships]=await Promise.all([
     prisma.teamMembership.findMany({where:{teamId:old.teamId,athleteId:{in:athleteIds}},select:{athleteId:true}}),
     prisma.athlete.findMany({where:{id:{in:athleteIds},...(team.clubId?{clubId:team.clubId}:{clubId:null}),isActive:true},select:{id:true,name:true,fullName:true,displayName:true,isActive:true}}),
     team.clubId?prisma.teamMembership.findMany({where:{athleteId:{in:athleteIds},teamId:{not:old.teamId},team:{clubId:team.clubId}},select:{athleteId:true,teamId:true}}):Promise.resolve([]),
    ]);
    const memberIds=new Set(members.map(member=>member.athleteId));
    const externalIds=athleteIds.filter(athleteId=>!memberIds.has(athleteId));
    // Cross-team selection is authorized in this match context and remains strictly scoped to the match club.
    const eligibleCrossMemberships=otherMemberships;
    const validCrossIds=new Set(eligibleCrossMemberships.map(member=>member.athleteId));
    if(new Set(athletesInClub.map(athlete=>athlete.id)).size!==athleteIds.length||
      externalIds.some(athleteId=>!validCrossIds.has(athleteId))||
      (externalIds.length>0&&(!team.clubId||!['COACH','COORDINATOR'].includes(strategyRole))))
      return NextResponse.json({error:'A estratégia contém atletas sem associação válida num escalão autorizado deste clube ou sem autorização para convocatória inter-escalões'},{status:403});
   }
   const requestedCallups=new Set<string>(b.strategy.calledUpAthleteIds as string[]);
   const requestedStarters=new Set<string>(b.strategy.startingAthleteIds as string[]);
   const sourceTeamIds=(b.sourceTeamIds&&typeof b.sourceTeamIds==='object'&&!Array.isArray(b.sourceTeamIds)?b.sourceTeamIds:{}) as Record<string,string>;
   const [existingPlayers,sourceMemberships,callupAthletes,coachAssignments]=await Promise.all([
    prisma.matchPlayerStat.findMany({where:{matchId:id}}),
    requestedCallups.size?prisma.teamMembership.findMany({where:{athleteId:{in:[...requestedCallups]},team:{clubId:team.clubId??undefined}},select:{athleteId:true,teamId:true,team:{select:{id:true,name:true,clubId:true}}}}):Promise.resolve([]),
    requestedCallups.size?prisma.athlete.findMany({where:{id:{in:[...requestedCallups]},...(team.clubId?{clubId:team.clubId}:{clubId:null}),isActive:true},select:{id:true,name:true,isActive:true}}):Promise.resolve([]),
    strategyRole==='COACH'?prisma.coachAssignment.findMany({where:{userId:user.id},select:{teamId:true}}):Promise.resolve([]),
   ]);
   const assignedSourceTeamIds=coachAssignments.map(assignment=>assignment.teamId);
   const athleteById=new Map(callupAthletes.map(athlete=>[athlete.id,athlete]));
   const previousByAthlete=new Map(existingPlayers.map(player=>[player.athleteId,player]));
   const sourceByAthlete=new Map<string,{id:string;name:string;clubId:string|null}>();
   for(const athleteId of requestedCallups){
    const athlete=athleteById.get(athleteId);
    if(!athlete||!athlete.isActive)return NextResponse.json({error:'Só podes convocar atletas ativos e associados a este clube.'},{status:403});
    const previous=previousByAthlete.get(athleteId);
    const memberships=sourceMemberships.filter(item=>item.athleteId===athleteId);
    const sourceTeamId=previous?.sourceTeamId||sourceTeamIds[athleteId]||(memberships.find(item=>item.teamId===old.teamId)?.teamId)||memberships[0]?.teamId||'';
    const membership=memberships.find(item=>item.teamId===sourceTeamId);
    if(!membership)return NextResponse.json({error:'A equipa de origem da convocatória não está associada ao atleta.'},{status:400});
    const strategyRole=(scope?.role??user.role) as import('../../../lib/v055-policies').V055Role;
    if(!canCoachAccessSourceTeam(strategyRole,old.teamId,sourceTeamId,assignedSourceTeamIds)||!canCallUpFromAnotherTeam({role:strategyRole,matchTeamId:old.teamId,sourceTeamId,matchClubId:team.clubId,sourceTeamClubId:membership.team.clubId,athleteClubId:team.clubId,athleteActive:athlete.isActive,hasSourceMembership:true}))
     return NextResponse.json({error:'Atleta ou equipa de origem inválidos para esta convocatória. Os treinadores só podem selecionar atletas dos escalões que lhes estão atribuídos.'},{status:403});
    sourceByAthlete.set(athleteId,membership.team);
   }
   const newlyCalledUpAthleteIds: string[] = [];
   const match=await prisma.$transaction(async tx=>{
    const updatedMatch=await tx.match.update({where:{id},data:{strategy:b.strategy}});
    const previousStrategy=old.strategy&&typeof old.strategy==='object'&&!Array.isArray(old.strategy)?old.strategy as Record<string,unknown>:{};
    await writeSportsAudit(tx,{clubId:team.clubId,actorId:user.id,entityType:'MATCH_STRATEGY',entityId:id,action:'UPDATED',before:{tacticalGameModelId:previousStrategy.tacticalGameModelId??null},after:{tacticalGameModelId:b.strategy.tacticalGameModelId??null,positionsCount:Array.isArray(b.strategy.positions)?b.strategy.positions.length:0,calledUpCount:Array.isArray(b.strategy.calledUpAthleteIds)?b.strategy.calledUpAthleteIds.length:0},metadata:{teamId:old.teamId}});
    const allAffectedIds=new Set([...existingPlayers.map(player=>player.athleteId),...requestedCallups]);
    for(const athleteId of allAffectedIds){
     const previous=previousByAthlete.get(athleteId);
     const calledUp=requestedCallups.has(athleteId);
     const starter=calledUp&&requestedStarters.has(athleteId);
     if(!previous&&!calledUp)continue;
     const sourceTeam=sourceByAthlete.get(athleteId);
     const sourceTeamId=previous?.sourceTeamId||sourceTeam?.id||old.teamId;
     const updated=await tx.matchPlayerStat.upsert({
      where:{matchId_athleteId:{matchId:id,athleteId}},
      create:{matchId:id,athleteId,sourceTeamId,calledUp:true,starter,played:false,minutes:0,goals:0,ownGoals:0,assists:0},
      update:{calledUp,starter,sourceTeamId},
     });
     if(!previous||previous.calledUp!==calledUp||previous.starter!==starter){
      await writeSportsAudit(tx,{clubId:team.clubId,actorId:user.id,entityType:'MATCH_CALLUP',entityId:id+':'+athleteId,action:calledUp?(previous?.calledUp?'STRATEGY_UPDATED':'CALLED_UP'):'REMOVED_FROM_CALLUP',before:previous?{...previous}:null,after:{...updated},metadata:{matchId:id,matchTeamId:old.teamId,sourceTeamId,sourceTeamName:sourceTeam?.name||null}});
     }
     if(calledUp&&!previous?.calledUp)newlyCalledUpAthleteIds.push(athleteId);
    }
    return updatedMatch;
   });
   await runBestEffortSideEffect('api/matches strategy notifications',async()=>{
    for(const athleteId of newlyCalledUpAthleteIds){
     const emitted=await prisma.$transaction(tx=>emitTeamActivityNotification(tx,{
      clubId:team.clubId,teamId:old.teamId,athleteId,sourceType:'MATCH',sourceId:id,
      eventKey:'match-callup:'+id+':'+athleteId+':'+randomUUID(),type:'CALLUP_PUBLISHED',
      title:'Nova convocatória',body:'O atleta associado à tua conta foi convocado. Consulta a área de jogos para ver os detalhes.',href:'/jogos',
     }));
     await Promise.all(emitted.emailDeliveryIds.map(enqueueActivityDeliveryMail));
    }
   });
   return NextResponse.json({match});
  }
  if(b.action==='report'){
   const reportRole=scope?.role??user.role;
   if(!canManagePostMatchAnalysis(reportRole))return NextResponse.json({error:'O relatório coletivo está reservado à equipa técnica.'},{status:403});
   if(old.status!=='COMPLETED')return NextResponse.json({error:'O relatório coletivo só pode ser fechado depois de terminar o jogo.'},{status:409});
   const checklist=b.materialChecklist;
   const report=b.collectiveReport;
   const keys=['offensiveOrganization','defensiveTransition','defensiveOrganization','offensiveTransition','defensiveSetPieces','offensiveSetPieces','statistics'];
   if(!Array.isArray(checklist)||checklist.length>40||checklist.some((item:any)=>typeof item!=='string'||item.trim().length>120))return NextResponse.json({error:'Lista de material inválida'},{status:400});
   if(!report||typeof report!=='object'||Array.isArray(report)||keys.some(key=>typeof report[key]!=='string'||report[key].length>3000))return NextResponse.json({error:'Relatório coletivo inválido'},{status:400});
   const principleKeys=['offensiveOrganization','defensiveTransition','defensiveOrganization','offensiveTransition','offensiveSetPieces','defensiveSetPieces'];
   const existingReviews=(old.collectiveReport&&typeof old.collectiveReport==='object'&&!Array.isArray(old.collectiveReport)?(old.collectiveReport as Record<string,unknown>).principleReviews:undefined);
   const principleReviews=report.principleReviews===undefined?existingReviews:report.principleReviews;
   if(principleReviews!==undefined&&(!principleReviews||typeof principleReviews!=='object'||Array.isArray(principleReviews)||principleKeys.some(key=>{
    const review=(principleReviews as Record<string,any>)[key];
    return !review||typeof review!=='object'||!['NOT_REVIEWED','EXECUTED','PARTIAL','NOT_EXECUTED'].includes(review.status)||['strengths','deviations','correctiveAction'].some(field=>typeof review[field]!=='string'||review[field].length>1500);
   })))return NextResponse.json({error:'A avaliação dos seis princípios táticos é inválida.'},{status:400});
   const match=await prisma.$transaction(async tx=>{
    const updated=await tx.match.update({where:{id},data:{materialChecklist:checklist.map((item:string)=>item.trim()).filter(Boolean),collectiveReport:{...Object.fromEntries(keys.map(key=>[key,report[key].trim()])),...(principleReviews!==undefined?{principleReviews}: {})}}});
    await writeSportsAudit(tx,{clubId:old.clubId,actorId:user.id,entityType:'MATCH_REPORT',entityId:id,action:'UPDATED',before:{hasReport:Boolean(old.collectiveReport),checklistCount:Array.isArray(old.materialChecklist)?old.materialChecklist.length:0},after:{hasReport:true,checklistCount:checklist.length,principleReviewsUpdated:principleReviews!==undefined},metadata:{teamId:old.teamId}});
    return updated;
   });
   return NextResponse.json({match});
  }
  if(b.action==='player'){
   const [competitionRules,currentStarters]=await Promise.all([
    old.competitionId?prisma.competition.findFirst({where:{id:old.competitionId,clubId:old.clubId??undefined},select:{gameFormat:true,durationMinutes:true}}):Promise.resolve(null),
    prisma.matchPlayerStat.count({where:{matchId:id,starter:true,athleteId:{not:String(b.athleteId||'')}}}),
   ]);
   const teamFormat=await prisma.team.findUnique({where:{id:old.teamId},select:{gameFormat:true}});
   const maxStarters=maxStartersForGameFormat(teamFormat?.gameFormat)??maxStartersForGameFormat(competitionRules?.gameFormat);
   const effectiveDuration=old.durationMinutes??competitionRules?.durationMinutes??null;
   const data=parseMatchPlayer(b,{durationMinutes:effectiveDuration,maxStarters,currentStarters});
   const [teamRecord,athleteRecord,previous]=await Promise.all([
    prisma.team.findUnique({where:{id:old.teamId,...(scope?{clubId:scope.clubId}:{})},select:{id:true,clubId:true}}),
    prisma.athlete.findUnique({where:{id:data.athleteId},select:{id:true,name:true,clubId:true,isActive:true}}),
    prisma.matchPlayerStat.findUnique({where:{matchId_athleteId:{matchId:id,athleteId:data.athleteId}}}),
   ]);
   if(!teamRecord||!athleteRecord||(teamRecord.clubId&&athleteRecord.clubId!==teamRecord.clubId))return NextResponse.json({error:'Atleta não pertence ao clube do jogo'},{status:400});
   if(old.status!=='COMPLETED'&&(data.played||data.minutes||data.goals||data.ownGoals||data.assists||data.rating!==null))return NextResponse.json({error:'Conclui o jogo antes de registar estatísticas'},{status:400});
   if(!previous&&!data.calledUp)return NextResponse.json({player:null});
   const sourceTeamId=typeof b.sourceTeamId==='string'&&b.sourceTeamId.trim()?b.sourceTeamId.trim():(previous?.sourceTeamId||old.teamId);
   const actorRole=(scope?.role??user.role) as import('../../../lib/v055-policies').V055Role;
   const [sourceMembership,sourceTeam,coachAssignments]=await Promise.all([
    prisma.teamMembership.findUnique({where:{teamId_athleteId:{teamId:sourceTeamId,athleteId:data.athleteId}},select:{teamId:true}}),
    prisma.team.findUnique({where:{id:sourceTeamId,clubId:teamRecord.clubId??undefined},select:{id:true,name:true,clubId:true}}),
    actorRole==='COACH'?prisma.coachAssignment.findMany({where:{userId:user.id},select:{teamId:true}}):Promise.resolve([]),
   ]);
   if(!sourceMembership||!sourceTeam)return NextResponse.json({error:'A equipa de origem não está associada a este atleta ou não pertence ao clube do jogo.'},{status:400});
   const assignedSourceTeamIds=coachAssignments.map(assignment=>assignment.teamId);
   if(!canCoachAccessSourceTeam(actorRole,old.teamId,sourceTeamId,assignedSourceTeamIds)||!canCallUpFromAnotherTeam({role:actorRole,matchTeamId:old.teamId,sourceTeamId,matchClubId:teamRecord.clubId,sourceTeamClubId:sourceTeam.clubId,athleteClubId:athleteRecord.clubId,athleteActive:athleteRecord.isActive||!!previous?.calledUp,hasSourceMembership:!!sourceMembership}))return NextResponse.json({error:!athleteRecord.isActive&&!previous?.calledUp?'O atleta está desativado. É necessário reativá-lo antes da convocatória.':'Atleta, equipa de origem ou permissões inválidas para esta convocatória. Os treinadores só podem selecionar atletas dos escalões que lhes estão atribuídos.'},{status:403});
   const {athleteId,...stats}=data;
   const otherStats=await prisma.matchPlayerStat.findMany({where:{matchId:id,athleteId:{not:athleteId}},select:{goals:true,ownGoals:true}});
   const teamGoals=otherStats.reduce((n,p)=>n+p.goals,0)+data.goals+(old.ownGoalsFor??0);
   const concededOwnGoals=otherStats.reduce((n,p)=>n+p.ownGoals,0)+data.ownGoals;
   if(old.goalsFor!==null&&teamGoals>old.goalsFor)return NextResponse.json({error:'Os golos individuais e os golos próprios do adversário não podem exceder o resultado da equipa.'},{status:400});
   if(old.goalsAgainst!==null&&concededOwnGoals>old.goalsAgainst)return NextResponse.json({error:'Os golos próprios dos atletas não podem exceder os golos sofridos.'},{status:400});
   const player=await prisma.$transaction(async tx=>{
    const updated=await tx.matchPlayerStat.upsert({where:{matchId_athleteId:{matchId:id,athleteId}},create:{matchId:id,athleteId,...stats,sourceTeamId},update:{...stats,sourceTeamId}});
    await writeSportsAudit(tx,{clubId:teamRecord.clubId,actorId:user.id,entityType:'MATCH_CALLUP',entityId:id+':'+athleteId,action:data.calledUp?(previous?.calledUp?'PLAYER_STATS_UPDATED':'CALLED_UP'):'REMOVED_FROM_CALLUP',before:previous?{...previous}:null,after:{...updated},metadata:{matchId:id,matchTeamId:old.teamId,sourceTeamId,sourceTeamName:sourceTeam.name,athleteName:athleteRecord.name}});
    return updated;
   });
   if(data.calledUp&&!previous?.calledUp){
    await runBestEffortSideEffect('api/matches player call-up notification',async()=>{
     const emitted=await prisma.$transaction(tx=>emitTeamActivityNotification(tx,{
      clubId:old.clubId,
      teamId:old.teamId,
      athleteId,
      sourceType:'MATCH',
      sourceId:id,
      eventKey:'match-callup:'+id+':'+athleteId+':'+randomUUID(),
      type:'CALLUP_PUBLISHED',
      title:'Nova convocatória',
      body:'O atleta associado à tua conta foi convocado. Consulta a área de jogos para ver os detalhes.',
      href:'/jogos',
     }));
     await Promise.all(emitted.emailDeliveryIds.map(enqueueActivityDeliveryMail));
    });
   }
   return NextResponse.json({player});
  }
  const data=parseMatch({...b,teamId:old.teamId});
  const statusTransitionError=validateMatchStatusTransition(old.status,data.status);
  if(statusTransitionError)return NextResponse.json({error:statusTransitionError},{status:409});
  if(!isOperationalMatchStatus(data.status)&&data.status!==old.status)
   return NextResponse.json({error:'Os estados Adiado e Cancelado são históricos e não podem ser novamente atribuídos. Arquiva o jogo.'},{status:400});
  const team=await prisma.team.findUnique({where:{id:old.teamId,...(scope?{clubId:scope.clubId}:{})},select:{id:true,clubId:true,season:true}});
  if(!team)return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  const clubId=typeof b.opponentClubId==='string'?b.opponentClubId:null;
  if(clubId){const club=await prisma.opponentClub.findUnique({where:{id:clubId}});if(!club||(team.clubId&&club.clubId!==team.clubId))return NextResponse.json({error:'Clube adversário não encontrado'},{status:400});if(!club.isActive&&clubId!==old.opponentClubId)return NextResponse.json({error:'Clube adversário inativo'},{status:400});data.opponent=club.name;}
  const matchData=await resolveMatchReferences({...data,opponentClubId:clubId,durationMinutes:b.durationMinutes===undefined?old.durationMinutes:data.durationMinutes,ownGoalsFor:b.ownGoalsFor===undefined?old.ownGoalsFor:data.ownGoalsFor},team,old);
  const recordedStats=await prisma.matchPlayerStat.findMany({where:{matchId:id},select:{goals:true,ownGoals:true}});
  const recordedGoals=recordedStats.reduce((n,p)=>n+p.goals,0)+matchData.ownGoalsFor;
  const recordedOwnGoals=recordedStats.reduce((n,p)=>n+p.ownGoals,0);
  if(matchData.goalsFor!==null&&recordedGoals>matchData.goalsFor)return NextResponse.json({error:'O resultado não pode ser inferior aos golos individuais e aos golos próprios do adversário já registados.'},{status:409});
  if(matchData.goalsAgainst!==null&&recordedOwnGoals>matchData.goalsAgainst)return NextResponse.json({error:'O resultado não pode ser inferior aos autogolos dos atletas já registados.'},{status:409});
  if(matchData.durationMinutes!==null&&await prisma.matchPlayerStat.count({where:{matchId:id,minutes:{gt:matchData.durationMinutes}}}))return NextResponse.json({error:'A duração não pode ser inferior aos minutos já registados. Ajusta primeiro as participações.'},{status:409});
  if(old.goalsFor!==null&&matchData.ownGoalsFor>old.goalsFor)return NextResponse.json({error:'Os golos próprios do adversário não podem exceder o resultado da equipa.'},{status:400});
  const relevantChange =
   old.kickoff.getTime() !== matchData.kickoff.getTime() ||
   old.venueId !== (matchData.venueId ?? null) ||
   old.venue !== (matchData.venue ?? null) ||
   old.status !== matchData.status;
  const activityDeliveryIds: string[] = [];
  const match=await prisma.$transaction(async tx=>{
   const saved=await tx.match.update({where:{id},data:{...matchData,opponentClubId:clubId,clubId:team.clubId}});
   await writeSportsAudit(tx,{clubId:team.clubId,actorId:user.id,entityType:'MATCH',entityId:id,action:'UPDATED',before:{kickoff:old.kickoff,status:old.status,venueId:old.venueId,venue:old.venue,goalsFor:old.goalsFor,goalsAgainst:old.goalsAgainst},after:{kickoff:saved.kickoff,status:saved.status,venueId:saved.venueId,venue:saved.venue,goalsFor:saved.goalsFor,goalsAgainst:saved.goalsAgainst},metadata:{changedFields:Object.keys(matchData),teamId:old.teamId}});
   if(relevantChange){
    const emitted=await emitTeamActivityNotification(tx,{
     clubId:team.clubId,
     teamId:old.teamId,
     sourceType:'MATCH',
     sourceId:id,
     eventKey:'match-changed:'+id+':'+old.updatedAt.getTime(),
     type:'MATCH_CHANGED',
     title:'Alteração num jogo',
     body:'A data, hora, recinto ou estado de um jogo da tua equipa foi atualizado. Consulta o calendário para ver os detalhes.',
     href:'/jogos',
     includeCoaches:true,
    });
    activityDeliveryIds.push(...emitted.emailDeliveryIds);
   }
   return saved;
  });
  await runBestEffortSideEffect('api/matches update email delivery',()=>Promise.all(activityDeliveryIds.map(enqueueActivityDeliveryMail)));
  return NextResponse.json({match});
 }catch(e){console.error('[api/matches] PATCH failed',e);const message=e instanceof Error?e.message:'Dados inválidos';const transient=/Transaction API error|Transaction not found|P2028/i.test(message);return NextResponse.json({error:message},{status:transient?503:400})}
}
