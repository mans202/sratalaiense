import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../lib/db';
import { sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../lib/club-permissions';
import { canPublishEvaluation } from '../../../lib/evaluation-policy';
import { writeSportsAudit } from '../../../lib/sports-audit';
import { emitTeamActivityNotification } from '../../../lib/activity-notifications';
import { enqueueActivityDeliveryMail } from '../../../lib/email/queue';
import { canReopenEvaluation } from '../../../lib/v055-policies';
import { runBestEffortSideEffect } from '../../../lib/notification-delivery-resilience';
import { canCreateEvaluationInTeam } from '../../../lib/evaluation-team-policy';
import { evaluationCriteria, fieldPositions } from '../../../lib/evaluation-criteria';
import { parseServerPagination, serverPaginationMetadata } from '../../../lib/server-pagination';
import {validateEvaluationScores,validateDraftScores,parseEvaluationBirthDate,validateEvaluationNotes} from '../../../lib/evaluation-validation';

const criteria: readonly string[] = evaluationCriteria;
async function evaluationPrincipal() {
  const session = await sessionContext();
  if (!session) return null;
  const { user, impersonator } = session;
  if (user.role === 'SUPER_ADMIN' && !impersonator) return { user, role: 'SUPER_ADMIN', clubId: null };
  const scope = await currentClubScope(user.id);
  if (!scope) return null;
  return { user, role: scope.role, clubId: scope.clubId };
}
type Principal = NonNullable<Awaited<ReturnType<typeof evaluationPrincipal>>>;
async function hasEvaluationPermission(principal: Principal, action: Action, teamId?: string) {
  if (!principal.clubId) return true;
  return await canPerformClubAction({ userId: principal.user.id, clubId: principal.clubId, role: principal.role, area: 'EVALUATIONS', action, teamId });
}
async function canAccess(athleteId: string, principal: Principal) {
  const { user, role, clubId } = principal;
  const athlete = await prisma.athlete.findFirst({ where: { id: athleteId, ...(clubId ? { clubId } : {}) }, select: { id: true } });
  if (!athlete) return false;
  if (['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role)) return true;
  if (role !== 'COACH' || !clubId) return false;
  // A coach may work with any athlete in the same club, but only through
  // evaluations attached to a team assigned to that coach (enforced below).
  return !!await prisma.coachAssignment.findFirst({
    where: { userId: user.id, team: { clubId } },
    select: { teamId: true },
  });
}
export async function GET(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(principal.role)||!await hasEvaluationPermission(principal,'VIEW'))return NextResponse.json({error:'Acesso negado'},{status:403});
  const athleteId=req.nextUrl.searchParams.get('athleteId')||'';
  if(!athleteId||!await canAccess(athleteId,principal))return NextResponse.json({error:'Atleta não autorizado'},{status:403});
  const includeDeleted=req.nextUrl.searchParams.get('deleted')==='true'&&['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal.role);
  const where: Prisma.EvaluationWhereInput = {
    athleteId,
    deletedAt:includeDeleted?{not:null}:null,
    ...(principal.role==='COACH'?{AND:[
      {team:{coaches:{some:{userId:user.id}}}},
      {OR:[{authorId:user.id},{status:'PUBLISHED' as const}]},
    ]}:{})
  };
  const requested=parseServerPagination(req.nextUrl.searchParams,{defaultPageSize:10,maxPageSize:100});
  const total=await prisma.evaluation.count({where});
  const totalPages=Math.max(1,Math.ceil(total/requested.pageSize));
  const page=Math.min(requested.page,totalPages);
  const evaluations=await prisma.evaluation.findMany({
    where,
    include:{
      scores:true,
      author:{select:{name:true}},
      athlete:{select:{id:true,name:true,fullName:true,displayName:true,clubId:true,photoDataUrl:true}},
      team:{select:{id:true,name:true,season:true,clubId:true}},
    },
    orderBy:[{createdAt:'desc'},{id:'desc'}],
    skip:(page-1)*requested.pageSize,
    take:requested.pageSize,
  });
  const auditRows=evaluations.length?await prisma.sportsAuditLog.findMany({where:{entityType:'EVALUATION',entityId:{in:evaluations.map(e=>e.id)}},include:{actor:{select:{id:true,name:true}}},orderBy:[{createdAt:'desc'},{id:'desc'}]}):[];
  const auditsByEvaluation=new Map<string,typeof auditRows>();
  for(const row of auditRows){const current=auditsByEvaluation.get(row.entityId)||[];current.push(row);auditsByEvaluation.set(row.entityId,current);}
  const clubIds=[...new Set(evaluations.map(e=>e.team?.clubId||e.athlete.clubId).filter((id):id is string=>Boolean(id)))];
  const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true,logoUrl:true}}):[];
  const clubById=new Map(clubs.map(club=>[club.id,{name:club.name,logoUrl:club.logoUrl}]));
  const evaluationsWithClub=evaluations.map(({athlete,...evaluation})=>({...evaluation,athlete:{id:athlete.id,name:athlete.name,fullName:athlete.fullName,displayName:athlete.displayName},athletePhotoDataUrl:athlete.photoDataUrl,club:clubById.get(evaluation.team?.clubId||athlete.clubId||'')||null,canReopen:evaluation.status==='PUBLISHED'&&(evaluation.authorId===user.id||['COORDINATOR','SUPER_ADMIN'].includes(principal.role)),auditHistory:(auditsByEvaluation.get(evaluation.id)||[]).map(row=>({id:row.id,action:row.action,createdAt:row.createdAt,actor:row.actor}))}));
  return NextResponse.json({
    evaluations:evaluationsWithClub,
    canManage:['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal.role),
    canDeletePermanently:['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR'].includes(principal.role),
    pagination:serverPaginationMetadata(page,requested.pageSize,total),
  });
}
export async function POST(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(principal.role)||!await hasEvaluationPermission(principal,'CREATE'))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const athleteId=typeof b?.athleteId==='string'?b.athleteId:'';
  if(!athleteId||!await canAccess(athleteId,principal!))return NextResponse.json({error:'Atleta não autorizado'},{status:403});
  const athlete=await prisma.athlete.findUnique({where:{id:athleteId},select:{id:true,clubId:true,birthDate:true}});
  if(!athlete)return NextResponse.json({error:'Atleta inexistente'},{status:404});
  const periodYear=Number(b?.periodYear),periodQuarter=Number(b?.periodQuarter);
  if(!Number.isInteger(periodYear)||periodYear<2000||periodYear>2100||!Number.isInteger(periodQuarter)||periodQuarter<1||periodQuarter>4)return NextResponse.json({error:'Indica o ano e o trimestre da avaliação.'},{status:400});
  const teamId=typeof b?.teamId==='string'?b.teamId:'';
  const team=teamId?await prisma.team.findFirst({
    where:{id:teamId,...(principal.clubId?{clubId:principal.clubId}:{}),...(principal.role==='COACH'?{coaches:{some:{userId:user.id}}}:{})},
    select:{id:true,name:true,season:true,clubId:true,coaches:{select:{userId:true}}},
  }):null;
  if(!team||(principal.clubId&&team.clubId!==principal.clubId)||(team.clubId&&athlete.clubId!==team.clubId)||!canCreateEvaluationInTeam(user,{id:team.id,name:team.name,season:team.season,coachIds:team.coaches.map(c=>c.userId)}))return NextResponse.json({error:'Seleciona uma equipa do teu clube que esteja atribuída a ti.'},{status:403});
  if(!await hasEvaluationPermission(principal,'CREATE',team.id))return NextResponse.json({error:'Sem permissão para criar avaliações nesta equipa.'},{status:403});
  const clubId=team.clubId??athlete.clubId??principal.clubId??null;
  if(!validateDraftScores(b?.scores))return NextResponse.json({error:'Classificações inválidas (1 a 5)'},{status:400});
  const submittedBirthDate=parseEvaluationBirthDate(b?.birthDate);
  if(submittedBirthDate===undefined)return NextResponse.json({error:'Data de nascimento inválida'},{status:400});
  const birthDate=submittedBirthDate??athlete.birthDate;
  if(!validateEvaluationNotes(b))return NextResponse.json({error:'Posição ou campos de observação inválidos'},{status:400});
  const evaluation=await prisma.$transaction(async tx=>{
    if(submittedBirthDate)await tx.athlete.update({where:{id:athleteId},data:{birthDate:submittedBirthDate}});
    const created=await tx.evaluation.create({data:{clubId,athleteId,teamId,authorId:user.id,birthDate,periodYear,periodQuarter,observation:b.observation,strengths:b.strengths,improvements:b.improvements,technicalDirector:b.technicalDirector,position:b.position||null,status:'DRAFT',scores:{create:b.scores.map((s:{criterion:string;score:number})=>({criterion:s.criterion,score:s.score}))}},include:{scores:true}});
    await writeSportsAudit(tx,{clubId,actorId:user.id,entityType:'EVALUATION',entityId:created.id,action:'CREATED_DRAFT',after:created,metadata:{athleteId,teamId}});
    return created;
  });
  return NextResponse.json({evaluation},{status:201});
}
export async function PATCH(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(principal.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  if(!await hasEvaluationPermission(principal,b?.status==='PUBLISHED'?'PUBLISH':'UPDATE'))return NextResponse.json({error:'Sem permissão para alterar avaliações'},{status:403});
  const id=typeof b?.id==='string'?b.id:'';
  const evaluation=await prisma.evaluation.findUnique({where:{id},include:{scores:true,athlete:{select:{id:true,name:true,clubId:true}},team:{select:{id:true,name:true,season:true,clubId:true}}}});
  if(!evaluation||evaluation.deletedAt)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  if(principal.clubId&&evaluation.clubId!==principal.clubId)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  if(b?.action==='REOPEN'){
    const isAuthor=evaluation.authorId===user.id;
    const isCoordinator=principal.role==='COORDINATOR';
    if(evaluation.status!=='PUBLISHED')return NextResponse.json({error:'Só é possível reabrir avaliações publicadas.'},{status:409});
    if(!canReopenEvaluation(user.id,evaluation.authorId,principal.role as import('../../../lib/v055-policies').V055Role))return NextResponse.json({error:'Só o autor, o Coordenador ou o SUPER_ADMIN pode reabrir esta avaliação.'},{status:403});
    if(!await hasEvaluationPermission(principal,'UPDATE',evaluation.teamId??undefined))return NextResponse.json({error:'Sem permissão para reabrir avaliações.'},{status:403});
    if(isCoordinator&&evaluation.teamId){
      const team=await prisma.team.findFirst({where:{id:evaluation.teamId,...(principal.clubId?{clubId:principal.clubId}:{})},select:{id:true}});
      if(!team)return NextResponse.json({error:'Equipa não autorizada.'},{status:403});
    }
    const reopened=await prisma.$transaction(async tx=>{
      const updated=await tx.evaluation.update({where:{id},data:{status:'DRAFT'},include:{scores:true}});
      await writeSportsAudit(tx,{clubId:evaluation.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'REOPENED_TO_DRAFT',before:evaluation,after:updated,metadata:{reason:'Manual reopen',teamId:evaluation.teamId}});
      return updated;
    });
    return NextResponse.json({evaluation:reopened});
  }
  const assigned=await canAccess(evaluation.athleteId,principal!)||evaluation.authorId===user.id;
  const assignedToEvaluationTeam=evaluation.authorId===user.id||['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal!.role)||!!(evaluation.teamId&&await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId:evaluation.teamId,userId:user.id}},select:{userId:true}}));
  if(!assignedToEvaluationTeam||!canPublishEvaluation(user,evaluation,assigned))return NextResponse.json({error:'Acesso negado ou avaliação já publicada'},{status:403});
  if(b?.status==='DRAFT'&&evaluation.status==='DRAFT'){
    if(!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal.role)&&evaluation.authorId!==user.id)return NextResponse.json({error:'Só o autor pode editar o rascunho.'},{status:403});
    if(!validateDraftScores(b?.scores))return NextResponse.json({error:'Classificações inválidas'},{status:400});
    const submittedBirthDate=parseEvaluationBirthDate(b?.birthDate);
    const periodYear=Number(b?.periodYear),periodQuarter=Number(b?.periodQuarter);
    if(submittedBirthDate===undefined||!validateEvaluationNotes(b)||!Number.isInteger(periodYear)||periodYear<2000||periodYear>2100||!Number.isInteger(periodQuarter)||periodQuarter<1||periodQuarter>4)return NextResponse.json({error:'Dados inválidos'},{status:400});
    const athlete=await prisma.athlete.findFirst({where:{id:evaluation.athleteId,...(principal.clubId?{clubId:principal.clubId}:{})},select:{id:true,birthDate:true}});
    if(!athlete)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
    const birthDate=submittedBirthDate??athlete.birthDate;
    const updated=await prisma.$transaction(async tx=>{
      if(submittedBirthDate)await tx.athlete.update({where:{id:athlete.id},data:{birthDate:submittedBirthDate}});
      const saved=await tx.evaluation.update({where:{id},data:{birthDate,periodYear,periodQuarter,observation:b.observation,strengths:b.strengths,improvements:b.improvements,technicalDirector:b.technicalDirector,position:b.position||null,scores:{deleteMany:{},create:b.scores.map((s:{criterion:string;score:number})=>({criterion:s.criterion,score:s.score}))}},include:{scores:true}});
      await writeSportsAudit(tx,{clubId:evaluation.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'DRAFT_UPDATED',before:evaluation,after:saved,metadata:{teamId:evaluation.teamId}});
      return saved;
    });
    return NextResponse.json({evaluation:updated});
  }
  if(b?.status==='PUBLISHED'&&evaluation.status==='DRAFT'){
    const scores=await prisma.evaluationScore.findMany({where:{evaluationId:id},select:{criterion:true,score:true}});
    if(!validateEvaluationScores(scores))return NextResponse.json({error:'Completa os 26 critérios atuais antes de publicar. As avaliações históricas com o critério motor combinado mantêm a validação original.'},{status:400});
    const published=await prisma.$transaction(async tx=>{
      const saved=await tx.evaluation.update({where:{id},data:{status:'PUBLISHED'},include:{scores:true}});
      await writeSportsAudit(tx,{clubId:evaluation.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'PUBLISHED',before:evaluation,after:saved,metadata:{teamId:evaluation.teamId}});

      return saved;
    });
    await runBestEffortSideEffect('api/evaluations publish notifications',async()=>{
      if(!evaluation.teamId)return;
      const emitted=await prisma.$transaction(tx=>emitTeamActivityNotification(tx,{
        clubId:evaluation.clubId,teamId:evaluation.teamId!,athleteId:evaluation.athleteId,
        sourceType:'EVALUATION',sourceId:id,eventKey:'evaluation-published:'+id,
        type:'EVALUATION_PUBLISHED',title:'Nova avaliação publicada',
        body:'Foi publicada uma nova avaliação desportiva. Consulta a área do atleta para ver os detalhes.',href:'/atleta',
      }));
      await Promise.all(emitted.emailDeliveryIds.map(enqueueActivityDeliveryMail));
    });
    return NextResponse.json({evaluation:published});
  }
  return NextResponse.json({error:'Transição de estado inválida'},{status:400});
}

export async function DELETE(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(!await hasEvaluationPermission(principal,'DELETE'))return NextResponse.json({error:'Sem permissão para eliminar avaliações'},{status:403});
  const body=await req.json().catch(()=>null);
  const id=typeof body?.id==='string'?body.id:'';
  if(!id)return NextResponse.json({error:'Identificador inválido'},{status:400});
  const evaluation=await prisma.evaluation.findUnique({where:{id},include:{scores:true,athlete:{select:{id:true,name:true,clubId:true}},team:{select:{id:true,name:true,season:true,clubId:true}}}});
  if(!evaluation)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  if(!await canAccess(evaluation.athleteId,principal!))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(body?.permanent===true){
    if(!evaluation.deletedAt)return NextResponse.json({error:'A avaliação tem de estar no arquivo antes da eliminação definitiva.'},{status:409});
    const elevated=['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR'].includes(principal.role);
    if(!elevated)return NextResponse.json({error:'Só a coordenação ou administração pode eliminar definitivamente avaliações.'},{status:403});
    await prisma.$transaction(async tx=>{
      await writeSportsAudit(tx,{clubId:evaluation.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'PERMANENTLY_DELETED',before:evaluation,after:{deleted:true,permanent:true},metadata:{teamId:evaluation.teamId}});
      await tx.evaluationScore.deleteMany({where:{evaluationId:id}});
      await tx.evaluation.delete({where:{id}});
    });
    return NextResponse.json({success:true,permanent:true});
  }
  if(evaluation.deletedAt)return NextResponse.json({error:'Avaliação já eliminada'},{status:409});
  await prisma.$transaction(async tx=>{
    const updated=await tx.evaluation.update({where:{id},data:{deletedAt:new Date(),deletedById:user.id},include:{scores:true}});
    await writeSportsAudit(tx,{clubId:evaluation.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'SOFT_DELETED',before:evaluation,after:updated,metadata:{teamId:evaluation.teamId}});
  });
  return NextResponse.json({success:true,permanent:false});
}

export async function PUT(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(!await hasEvaluationPermission(principal,'UPDATE'))return NextResponse.json({error:'Sem permissão para restaurar avaliações'},{status:403});
  const body=await req.json().catch(()=>null);
  const id=typeof body?.id==='string'?body.id:'';
  if(!id)return NextResponse.json({error:'Identificador inválido'},{status:400});
  const target=await prisma.evaluation.findUnique({where:{id},include:{scores:true,athlete:{select:{id:true,name:true,clubId:true}},team:{select:{id:true,name:true,season:true,clubId:true}}}});
  if(!target||!await canAccess(target.athleteId,principal!))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(!target.deletedAt)return NextResponse.json({error:'Avaliação não está no arquivo.'},{status:409});
  await prisma.$transaction(async tx=>{
    const restored=await tx.evaluation.update({where:{id},data:{deletedAt:null,deletedById:null},include:{scores:true}});
    await writeSportsAudit(tx,{clubId:target.clubId,actorId:user.id,entityType:'EVALUATION',entityId:id,action:'RESTORED',before:target,after:restored,metadata:{teamId:target.teamId}});
  });
  return NextResponse.json({success:true});
}
