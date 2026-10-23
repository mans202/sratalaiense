import {NextResponse} from 'next/server';
import {prisma} from '../../../lib/db';
import {paymentUser,canManage,sameOrigin} from '../../../lib/payments';
export async function POST(req:Request){
 try{
  if(!sameOrigin(req))return new Response('Origem inválida',{status:403});
  const user=await paymentUser();if(!canManage(user.role))return new Response('Sem permissão',{status:403});
  const form=await req.formData(),action=String(form.get('action')||'');
  if(action==='settings'){
   const iban=String(form.get('iban')||'').replace(/\s/g,'').toUpperCase();
   const beneficiary=String(form.get('beneficiary')||'').trim();
   const reminderDays=Number(form.get('reminderDays')||5);
   if(!/^PT50[0-9]{21}$/.test(iban)||!beneficiary||beneficiary.length>160||!Number.isInteger(reminderDays)||reminderDays<0||reminderDays>30)return new Response('IBAN português ou dados inválidos',{status:400});
   await prisma.paymentSettings.upsert({where:{id:'club'},create:{id:'club',iban,beneficiary,reminderDays,paymentInstructions:String(form.get('instructions')||'').slice(0,1000)},update:{iban,beneficiary,reminderDays,paymentInstructions:String(form.get('instructions')||'').slice(0,1000)}});
  }else if(action==='create'){
   const athleteId=String(form.get('athleteId')||''),label=String(form.get('label')||'').trim();
   const amountEuros=String(form.get('amountEuros')||'').trim().replace(',','.');
   const amount=Number(amountEuros)*100,date=String(form.get('dueDate')||'');
   if(!athleteId||!label||label.length>140||!Number.isSafeInteger(Math.round(amount))||Math.abs(amount-Math.round(amount))>0.00001||amount<0||amount>100000000||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(new Date(date+'T12:00:00Z').getTime()))return new Response('Dados inválidos',{status:400});
   const exists=await prisma.athlete.findUnique({where:{id:athleteId},select:{id:true}});
   if(!exists)return new Response('Atleta inexistente',{status:404});
   await prisma.payment.create({data:{athleteId,label,amountCents:Math.round(amount),dueDate:new Date(date+'T12:00:00Z')}});
  }else return new Response('Ação inválida',{status:400});
  return NextResponse.redirect(new URL('/pagamentos',req.url),303);
 }catch(e){return new Response('Erro ao guardar pagamento',{status:500})}
}
