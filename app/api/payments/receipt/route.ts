import {NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {paymentUser,canSeePayment,sameOrigin} from '../../../../lib/payments';
import {isSupportedReceipt} from '../../../../lib/payment-validation';
import {encryptReceipt,decryptReceipt} from '../../../../lib/receipt-crypto';
export async function POST(req:Request){
 if(!sameOrigin(req))return new Response('Origem inválida',{status:403});
 try{
  const user=await paymentUser();
  if(user.role!=='GUARDIAN')return new Response('Apenas encarregados de educação',{status:403});
  const form=await req.formData(),id=String(form.get('paymentId')||''),file=form.get('receipt');
  const payment=await prisma.payment.findUnique({where:{id},select:{athleteId:true,status:true}});
  if(!payment||!await canSeePayment(user,payment.athleteId))return new Response('Sem permissão',{status:403});
  if(!['PENDING','OVERDUE'].includes(payment.status))return new Response('Pagamento fechado',{status:409});
  if(!(file instanceof File)||file.size===0||file.size>2*1024*1024)return new Response('Ficheiro inválido (máximo 2 MB)',{status:400});
  const bytes=new Uint8Array(await file.arrayBuffer());
  const mime=isSupportedReceipt(bytes);
  if(!mime)return new Response('Apenas PDF, PNG ou JPG válidos',{status:400});
  const result=await prisma.payment.updateMany({where:{id,status:{in:['PENDING','OVERDUE']}},data:{receiptBytes:Uint8Array.from(encryptReceipt(bytes)),receiptMime:mime,receiptName:file.name.slice(0,180),submittedById:user.id,submittedAt:new Date(),status:'UNDER_REVIEW',reviewedAt:null,reviewedById:null}});
  if(result.count!==1)return new Response('Pagamento já submetido ou fechado',{status:409});
  return NextResponse.redirect(new URL('/pagamentos',req.url),303);
 }catch{return new Response('Erro ao enviar comprovativo',{status:500})}
}

export async function GET(req:Request){
 try{
  const user=await paymentUser(),id=new URL(req.url).searchParams.get('id')||'';
  const payment=await prisma.payment.findUnique({where:{id},select:{athleteId:true,receiptBytes:true,receiptMime:true}});
  if(!payment||!await canSeePayment(user,payment.athleteId))return new Response('Sem permissão',{status:403});
  if(!payment.receiptBytes)return new Response('Sem comprovativo',{status:404});
  return new Response(new Uint8Array(decryptReceipt(payment.receiptBytes)),{headers:{'Content-Type':payment.receiptMime||'application/octet-stream','Content-Disposition':'attachment; filename="comprovativo"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Erro ao consultar comprovativo',{status:500})}
}
