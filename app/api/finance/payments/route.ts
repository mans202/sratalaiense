import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {currentUser} from '../../../../lib/session';
import {canManageFinance,validAmountCents,paymentWithinBalance} from '../../../../lib/finance-policy';

const fail=(error:string,status:number)=>NextResponse.json({error},{status});
export async function POST(req:NextRequest){
 try{
  const user=await currentUser();
  if(!user)return fail('Não autenticado.',401);
  if(!canManageFinance(user.role))return fail('Acesso negado.',403);
  const body=await req.json().catch(()=>null);
  if(!body||typeof body.chargeId!=='string'||!validAmountCents(body.amountCents)||!['CASH','BANK_TRANSFER','MBWAY','OTHER'].includes(body.method))return fail('Dados de pagamento inválidos.',400);
  const reference=typeof body.reference==='string'?body.reference.trim():null;
  if(reference&&reference.length>120)return fail('Referência demasiado longa.',400);
  const paidAt=body.paidAt===undefined?new Date():typeof body.paidAt==='string'?new Date(body.paidAt):new Date(NaN);
  if(Number.isNaN(paidAt.getTime()))return fail('Data de pagamento inválida.',400);
  const result=await prisma.$transaction(async tx=>{
   // Serialize payment writes for a charge to prevent concurrent overpayment.
   await tx.$queryRaw`SELECT "id" FROM "FinanceCharge" WHERE "id" = ${body.chargeId} FOR UPDATE`;
   const charge=await tx.financeCharge.findUnique({where:{id:body.chargeId},include:{payments:{select:{amountCents:true}}}});
   if(!charge)return {error:'Cobrança não encontrada.',status:404} as const;
   if(charge.status==='CANCELLED')return {error:'Cobrança anulada.',status:409} as const;
   const paid=charge.payments.reduce((total,p)=>total+p.amountCents,0);
   if(!paymentWithinBalance(body.amountCents,charge.amountCents,paid))return {error:'O pagamento excede o saldo em dívida.',status:409} as const;
   const payment=await tx.financePayment.create({data:{chargeId:charge.id,amountCents:body.amountCents,method:body.method,paidAt,reference,recordedById:user.id}});
   const total=paid+body.amountCents;
   await tx.financeCharge.update({where:{id:charge.id},data:{status:total===charge.amountCents?'PAID':'PARTIALLY_PAID'}});
   return {payment} as const;
  });
  if('error' in result)return fail(result.error ?? 'Erro de pagamento.',result.status ?? 409);
  return NextResponse.json({payment:result.payment},{status:201});
 }catch(e){console.error('Finance payment error',e);return fail('Serviço financeiro indisponível.',503)}
}
