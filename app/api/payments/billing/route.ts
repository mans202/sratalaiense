import {NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {paymentUser,canManage,sameOrigin} from '../../../../lib/payments';
import {parseEuroCents} from '../../../../lib/payment-validation';
import {monthlyCharge} from '../../../../lib/payment-billing';
export async function POST(req:Request){
 if(!sameOrigin(req))return new Response('Origem inválida',{status:403});
 try{
  const user=await paymentUser();if(!canManage(user.role))return new Response('Sem permissão',{status:403});
  const form=await req.formData(),action=String(form.get('action')||'');
  if(action==='rule'){
   const athleteId=String(form.get('athleteId')||''),amount=parseEuroCents(String(form.get('amountEuros')||'')),discount=Number(form.get('siblingDiscountPercent')||0),dueDay=Number(form.get('dueDay')||8);
   const isExempt=form.get('isExempt')==='on',active=form.get('active')==='on';
   if(!athleteId||amount===null||!monthlyCharge({monthlyAmountCents:amount,siblingDiscountPercent:discount,isExempt,dueDay,period:'2026-10'}))return new Response('Regra inválida',{status:400});
   const exists=await prisma.athlete.findUnique({where:{id:athleteId},select:{id:true}});if(!exists)return new Response('Atleta inexistente',{status:404});
   await prisma.paymentRule.upsert({where:{athleteId},create:{athleteId,monthlyAmountCents:amount,siblingDiscountPercent:discount,dueDay,isExempt,active},update:{monthlyAmountCents:amount,siblingDiscountPercent:discount,dueDay,isExempt,active}});
  }else if(action==='generate'){
   const period=String(form.get('period')||'');
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))return new Response('Período inválido',{status:400});
   const rules=await prisma.paymentRule.findMany({where:{active:true}});
   await prisma.$transaction(async tx=>{
    for(const rule of rules){
     const charge=monthlyCharge({...rule,period});if(!charge)throw new Error('Regra inválida');
     await tx.payment.upsert({where:{athleteId_billingPeriod:{athleteId:rule.athleteId,billingPeriod:period}},create:{athleteId:rule.athleteId,billingPeriod:period,label:'Mensalidade '+period,...charge},update:{}});
    }
   });
  }else return new Response('Ação inválida',{status:400});
  return NextResponse.redirect(new URL('/pagamentos',req.url),303);
 }catch{return new Response('Erro ao processar regras de cobrança',{status:500})}
}
