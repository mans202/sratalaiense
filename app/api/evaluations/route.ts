import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
import { canPublishEvaluation } from '../../../lib/evaluation-policy';
import { canCreateEvaluationInTeam } from '../../../lib/evaluation-team-policy';
import { evaluationCriteria, fieldPositions } from '../../../lib/evaluation-criteria';

const criteria: readonly string[] = evaluationCriteria;
async function canAccess(athleteId:string,user:{id:string;role:string}) {
  if(user.role==='ADMIN') return true;
  if(user.role!=='COACH') return false;
  return !!await prisma.teamMembership.findFirst({where:{athleteId,team:{coaches:{some:{userId:user.id}}}},select:{teamId:true}});
}
export async function GET(req:NextRequest) {
  const user=await currentUser();
  if(!user||!['ADMIN','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  const athleteId=req.nextUrl.searchParams.get('athleteId')||'';
  if(!athleteId||!await canAccess(athleteId,user))return NextResponse.json({error:'Atleta não autorizado'},{status:403});
  const evaluations=await prisma.evaluation.findMany({where:{athleteId,...(user.role==='ADMIN'?{}:{OR:[{authorId:user.id},{status:'PUBLISHED',team:{coaches:{some:{userId:user.id}}}}]})},include:{scores:true,author:{select:{name:true}},team:{select:{id:true,name:true,season:true}}},orderBy:{createdAt:'desc'}});
  return NextResponse.json({evaluations});
}
export async function POST(req:NextRequest) {
  const user=await currentUser();
  if(!user||!['ADMIN','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const athleteId=typeof b?.athleteId==='string'?b.athleteId:'';
  if(!athleteId||!await canAccess(athleteId,user))return NextResponse.json({error:'Atleta não autorizado'},{status:403});
  if(!await prisma.athlete.findUnique({where:{id:athleteId},select:{id:true}}))return NextResponse.json({error:'Atleta inexistente'},{status:404});
  const teamId=typeof b?.teamId==='string'?b.teamId:'';
  const membership=teamId?await prisma.teamMembership.findUnique({where:{teamId_athleteId:{teamId,athleteId}},select:{team:{select:{id:true,name:true,season:true,coaches:{select:{userId:true}}}}}}):null;
  if(!membership||!canCreateEvaluationInTeam(user,{id:membership.team.id,name:membership.team.name,season:membership.team.season,coachIds:membership.team.coaches.map(c=>c.userId)}))return NextResponse.json({error:'Seleciona uma equipa autorizada em que o atleta esteja inscrito.'},{status:403});
  if(!Array.isArray(b?.scores)||b.scores.length!==criteria.length||b.scores.some((s:unknown)=>!s||typeof s!=='object'||!criteria.includes((s as {criterion:string}).criterion)||!Number.isInteger((s as {score:number}).score)||(s as {score:number}).score<1||(s as {score:number}).score>5)||new Set(b.scores.map((s:{criterion:string})=>s.criterion)).size!==criteria.length)return NextResponse.json({error:'Classificações inválidas (1 a 5)'},{status:400});
  const birthDate=typeof b?.birthDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.birthDate)?new Date(b.birthDate+'T12:00:00.000Z'):null;
  if(b?.birthDate && (!birthDate||Number.isNaN(birthDate.getTime())||birthDate.toISOString().slice(0,10)!==b.birthDate))return NextResponse.json({error:'Data de nascimento inválida'},{status:400});
  const narrativeKeys=['observation','strengths','improvements','technicalDirector'] as const;
  if(narrativeKeys.some(key=>typeof b?.[key]!=='string'||b[key].length>3000))return NextResponse.json({error:'Preenche os campos de observação, pontos fortes, pontos a melhorar e diretor técnico (máximo 3000 caracteres).'}, {status:400});
  if(typeof b?.position!=='string'||(b.position!==''&&!fieldPositions.some(p=>p===b.position)))return NextResponse.json({error:'Posição inválida'},{status:400});
  const evaluation=await prisma.evaluation.create({data:{athleteId,teamId,authorId:user.id,birthDate,observation:b.observation,strengths:b.strengths,improvements:b.improvements,technicalDirector:b.technicalDirector,position:b.position||null,status:'DRAFT',scores:{create:b.scores.map((s:{criterion:string;score:number})=>({criterion:s.criterion,score:s.score}))}},include:{scores:true}});
  return NextResponse.json({evaluation},{status:201});
}
export async function PATCH(req:NextRequest) {
  const user=await currentUser();
  if(!user||!['ADMIN','COACH'].includes(user.role))return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const id=typeof b?.id==='string'?b.id:'';
  const evaluation=await prisma.evaluation.findUnique({where:{id},select:{id:true,athleteId:true,authorId:true,status:true,teamId:true}});
  if(!evaluation)return NextResponse.json({error:'Avaliação inexistente'},{status:404});
  const assigned=await canAccess(evaluation.athleteId,user);
  const assignedToEvaluationTeam=user.role==='ADMIN'||!!(evaluation.teamId&&await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId:evaluation.teamId,userId:user.id}},select:{userId:true}}));
  if(!assignedToEvaluationTeam||!canPublishEvaluation(user,evaluation,assigned))return NextResponse.json({error:'Acesso negado ou avaliação já publicada'},{status:403});
  if(b?.status==='PUBLISHED'&&evaluation.status==='DRAFT'){
    return NextResponse.json({evaluation:await prisma.evaluation.update({where:{id},data:{status:'PUBLISHED'}})});
  }
  return NextResponse.json({error:'Transição de estado inválida'},{status:400});
}
