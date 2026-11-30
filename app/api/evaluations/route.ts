import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { sessionContext } from '../../../lib/session';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../lib/club-permissions';
import { canPublishEvaluation } from '../../../lib/evaluation-policy';
import { canCreateEvaluationInTeam } from '../../../lib/evaluation-team-policy';
import { evaluationCriteria, fieldPositions } from '../../../lib/evaluation-criteria';
import {validateEvaluationScores,validateDraftScores,parseEvaluationBirthDate,validateEvaluationNotes} from '../../../lib/evaluation-validation';

const criteria: readonly string[] = evaluationCriteria;
async function evaluationPrincipal() {
  const session = await sessionContext();
  if (!session) return null;
  const { user, impersonator } = session;
  if (user.role === 'SUPER_ADMIN' && !impersonator) return { user, role: 'ADMIN', clubId: null };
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
  if (clubId) {
    const athlete = await prisma.athlete.findFirst({ where: { id: athleteId, clubId }, select: { id: true } });
    if (!athlete) return false;
  }
  if (['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE'].includes(role)) return true;
  if (role !== 'COACH') return false;
  return !!await prisma.teamMembership.findFirst({
    where: { athleteId, team: { ...(clubId ? { clubId } : {}), coaches: { some: { userId: user.id } } } },
    select: { teamId: true },
  });
}
export async function GET(req:NextRequest) {
  const principal=await evaluationPrincipal();
  const user=principal?.user;
  if(!user||!principal||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE','COACH'].includes(principal.role)||!await hasEvaluationPermission(principal,'VIEW'))return NextResponse.json({error:'Acesso negado'},{status:403});
  const athleteId=req.nextUrl.searchParams.get('athleteId')||'';
  if(!athleteId||!await canAccess(athleteId,principal!))return NextResponse.json({error:'Atleta não autorizado'},{status:403});
  const includeDeleted=req.nextUrl.searchParams.get('deleted')==='true'&&['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal!.role);
  const evaluations=await prisma.evaluation.findMany({where:{athleteId,deletedAt:includeDeleted?{not:null}:null,...(['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal!.role)?{}:{OR:[{authorId:user.id},{status:'PUBLISHED',team:{coaches:{some:{userId:user.id}}}}]})},include:{scores:true,author:{select:{name:true}},athlete:{select:{id:true,name:true,clubId:true,photoDataUrl:true}},team:{select:{id:true,name:true,season:true,clubId:true}}},orderBy:{createdAt:'desc'}});
  const clubIds=[...new Set(evaluations.map(e=>e.team?.clubId||e.athlete.clubId).filter((id):id is string=>Boolean(id)))];
  const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true,logoUrl:true}}):[];
  const clubById=new Map(clubs.map(club=>[club.id,{name:club.name,logoUrl:club.logoUrl}]));
  const evaluationsWithClub=evaluations.map(({athlete,...evaluation})=>({...evaluation,athlete:{id:athlete.id,name:athlete.name},athletePhotoDataUrl:athlete.photoDataUrl,club:clubById.get(evaluation.team?.clubId||athlete.clubId||'')||null}));
  return NextResponse.json({evaluations:evaluationsWithClub,canManage:['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal!.role),canDeletePermanently:['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR'].includes(principal!.role)});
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
  const membership=teamId?await prisma.teamMembership.findUnique({where:{teamId_athleteId:{teamId,athleteId}},select:{team:{select:{id:true,name:true,season:true,clubId:true,coaches:{select:{userId:true}}}}}}):null;
  if(!membership||(principal.clubId&&membership.team.clubId!==principal.clubId)||!canCreateEvaluationInTeam(user,{id:membership.team.id,name:membership.team.name,season:membership.team.season,coachIds:membership.team.coaches.map(c=>c.userId)}))return NextResponse.json({error:'Seleciona uma equipa autorizada em que o atleta esteja inscrito.'},{status:403});
  const clubId=membership.team.clubId??athlete.clubId??principal.clubId??null;
  if(!validateDraftScores(b?.scores))return NextResponse.json({error:'Classificações inválidas (1 a 5)'},{status:400});
  const submittedBirthDate=parseEvaluationBirthDate(b?.birthDate);
  if(submittedBirthDate===undefined)return NextResponse.json({error:'Data de nascimento inválida'},{status:400});
  const birthDate=submittedBirthDate??athlete.birthDate;
  if(!validateEvaluationNotes(b))return NextResponse.json({error:'Posição ou campos de observação inválidos'},{status:400});
  const evaluation=await prisma.$transaction(async tx=>{
    if(submittedBirthDate)await tx.athlete.update({where:{id:athleteId},data:{birthDate:submittedBirthDate}});
    return await tx.evaluation.create({data:{clubId,athleteId,teamId,authorId:user.id,birthDate,periodYear,periodQuarter,observation:b.observation,strengths:b.strengths,improvements:b.improvements,technicalDirector:b.technicalDirector,position:b.position||null,status:'DRAFT',scores:{create:b.scores.map((s:{criterion:string;score:number})=>({criterion:s.criterion,score:s.score}))}},include:{scores:true}});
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
  const evaluation=await prisma.evaluation.findUnique({where:{id},select:{id:true,athleteId:true,authorId:true,status:true,teamId:true,deletedAt:true}});
  if(!evaluation||evaluation.deletedAt)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  const assigned=await canAccess(evaluation.athleteId,principal!);
  const assignedToEvaluationTeam=['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(principal!.role)||!!(evaluation.teamId&&await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId:evaluation.teamId,userId:user.id}},select:{userId:true}}));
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
      return await tx.evaluation.update({where:{id},data:{birthDate,periodYear,periodQuarter,observation:b.observation,strengths:b.strengths,improvements:b.improvements,technicalDirector:b.technicalDirector,position:b.position||null,scores:{deleteMany:{},create:b.scores.map((s:{criterion:string;score:number})=>({criterion:s.criterion,score:s.score}))}},include:{scores:true}});
    });
    return NextResponse.json({evaluation:updated});
  }
  if(b?.status==='PUBLISHED'&&evaluation.status==='DRAFT'){
    const scores=await prisma.evaluationScore.findMany({where:{evaluationId:id},select:{criterion:true,score:true}});
    if(!validateEvaluationScores(scores))return NextResponse.json({error:'Completa os 25 critérios atuais antes de publicar. As avaliações históricas com o critério motor combinado mantêm a validação original.'},{status:400});
    return NextResponse.json({evaluation:await prisma.evaluation.update({where:{id},data:{status:'PUBLISHED'}})});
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
  const evaluation=await prisma.evaluation.findUnique({where:{id},select:{id:true,athleteId:true,deletedAt:true}});
  if(!evaluation)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  if(!await canAccess(evaluation.athleteId,principal!))return NextResponse.json({error:'Acesso negado'},{status:403});
  if(body?.permanent===true){
    if(!evaluation.deletedAt)return NextResponse.json({error:'A avaliação tem de estar no arquivo antes da eliminação definitiva.'},{status:409});
    const elevated=['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR'].includes(principal.role);
    if(!elevated)return NextResponse.json({error:'Só a coordenação ou administração pode eliminar definitivamente avaliações.'},{status:403});
    await prisma.$transaction(async tx=>{
      await tx.evaluationScore.deleteMany({where:{evaluationId:id}});
      await tx.evaluation.delete({where:{id}});
    });
    return NextResponse.json({success:true,permanent:true});
  }
  if(evaluation.deletedAt)return NextResponse.json({error:'Avaliação já eliminada'},{status:409});
  await prisma.evaluation.update({where:{id},data:{deletedAt:new Date(),deletedById:user.id}});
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
  const target=await prisma.evaluation.findUnique({where:{id},select:{athleteId:true}});
  if(!target||!await canAccess(target.athleteId,principal!))return NextResponse.json({error:'Acesso negado'},{status:403});
  const result=await prisma.evaluation.updateMany({where:{id,deletedAt:{not:null}},data:{deletedAt:null,deletedById:null}});
  if(!result.count)return NextResponse.json({error:'Avaliação eliminada não encontrada'},{status:404});
  return NextResponse.json({success:true});
}
