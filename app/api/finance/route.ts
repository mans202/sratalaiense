import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../lib/db';
import { currentUser } from '../../../lib/session';
import { canManageFinance, canViewAthleteFinance, validAmountCents } from '../../../lib/finance-policy';

const fail=(error:string,status:number)=>NextResponse.json({error},{status});
export async function GET(request:NextRequest) {
 try {
  const user=await currentUser();
  if(!user)return fail('Não autenticado.',401);
  const athleteId=request.nextUrl.searchParams.get('athleteId');
  if(!athleteId)return fail('Atleta obrigatório.',400);
  const linked= user.role==='GUARDIAN'
   ? await prisma.guardianLink.findMany({where:{userId:user.id},select:{athleteId:true}})
   : [];
  if(!canViewAthleteFinance(user.role,linked.map(x=>x.athleteId),athleteId))return fail('Acesso negado.',403);
  const charges=await prisma.financeCharge.findMany({where:{athleteId},include:{payments:{select:{id:true,amountCents:true,paidAt:true,method:true}}},orderBy:{dueAt:'desc'},take:100});
  return NextResponse.json({charges:charges.map(({payments,...charge})=>({...charge,paidCents:payments.reduce((sum,p)=>sum+p.amountCents,0),payments}))});
 }catch(e){console.error('Finance list error',e);return fail('Serviço financeiro indisponível.',503)}
}
export async function POST(request:NextRequest) {
 try {
  const user=await currentUser();
  if(!user)return fail('Não autenticado.',401);
  if(!canManageFinance(user.role))return fail('Acesso negado.',403);
  const body=await request.json().catch(()=>null);
  if(!body||typeof body.athleteId!=='string'||typeof body.description!=='string'||!body.description.trim()||body.description.length>180||!validAmountCents(body.amountCents))return fail('Dados de cobrança inválidos.',400);
  const dueAt=typeof body.dueAt==='string'?new Date(body.dueAt):new Date(NaN);
  if(Number.isNaN(dueAt.getTime()))return fail('Data de vencimento inválida.',400);
  const athlete=await prisma.athlete.findUnique({where:{id:body.athleteId},select:{id:true}});
  if(!athlete)return fail('Atleta não encontrado.',404);
  const charge=await prisma.financeCharge.create({data:{athleteId:athlete.id,description:body.description.trim(),amountCents:body.amountCents,dueAt}});
  return NextResponse.json({charge},{status:201});
 }catch(e){console.error('Finance create error',e);return fail('Serviço financeiro indisponível.',503)}
}
