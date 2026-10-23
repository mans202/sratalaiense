import {NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {paymentUser,canManage,sameOrigin} from '../../../../lib/payments';
export async function POST(req:Request){
 if(!sameOrigin(req))return new Response('Origem inválida',{status:403});
 try{
  const user=await paymentUser();if(!canManage(user.role))return new Response('Sem permissão',{status:403});
  const form=await req.formData(),id=String(form.get('paymentId')||''),status=String(form.get('status')||'');
  if(!['PENDING','PAID','EXEMPT'].includes(status))return new Response('Estado inválido',{status:400});
  const payment=await prisma.payment.findUnique({where:{id},select:{status:true,receiptBytes:true}});
  if(!payment)return new Response('Pagamento inexistente',{status:404});
  if(status==='PAID'&&!payment.receiptBytes)return new Response('Comprovativo necessário para validar',{status:409});
  const result=await prisma.payment.updateMany({where:{id,status:payment.status},data:{status:status as 'PENDING'|'PAID'|'EXEMPT',reviewedAt:new Date(),reviewedById:user.id}});
  if(result.count!==1)return new Response('O pagamento foi alterado entretanto',{status:409});
  return NextResponse.redirect(new URL('/pagamentos',req.url),303);
 }catch{return new Response('Erro ao validar pagamento',{status:500})}
}
