import {NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {paymentUser,canSeePayment,sameOrigin} from '../../../../lib/payments';
export async function POST(req:Request){
 if(!sameOrigin(req))return new Response('Origem inválida',{status:403});
 try{
  const user=await paymentUser();
  if(user.role!=='GUARDIAN')return new Response('Apenas encarregados de educação',{status:403});
  const form=await req.formData(),id=String(form.get('paymentId')||''),file=form.get('receipt');
  const payment=await prisma.payment.findUnique({where:{id},select:{athleteId:true,status:true}});
  if(!payment||!await canSeePayment(user,payment.athleteId))return new Response('Sem permissão',{status:403});
  if(!['PENDING','OVERDUE','UNDER_REVIEW'].includes(payment.status))return new Response('Pagamento fechado',{status:409});
  if(!(file instanceof File)||file.size===0||file.size>2*1024*1024)return new Response('Ficheiro inválido (máximo 2 MB)',{status:400});
  const bytes=new Uint8Array(await file.arrayBuffer());
  const pdf=bytes.length>4&&[37,80,68,70,45].every((v,i)=>bytes[i]===v);
  const png=bytes.length>8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
  const jpg=bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(!pdf&&!png&&!jpg)return new Response('Apenas PDF, PNG ou JPG',{status:400});
  const mime=pdf?'application/pdf':png?'image/png':'image/jpeg';
  await prisma.payment.update({where:{id},data:{receiptBytes:Buffer.from(bytes),receiptMime:mime,receiptName:file.name.slice(0,180),submittedById:user.id,submittedAt:new Date(),status:'UNDER_REVIEW',reviewedAt:null,reviewedById:null}});
  return NextResponse.redirect(new URL('/pagamentos',req.url),303);
 }catch{return new Response('Erro ao enviar comprovativo',{status:500})}
}

export async function GET(req:Request){
 try{
  const user=await paymentUser(),id=new URL(req.url).searchParams.get('id')||'';
  const payment=await prisma.payment.findUnique({where:{id},select:{athleteId:true,receiptBytes:true,receiptMime:true}});
  if(!payment||!await canSeePayment(user,payment.athleteId))return new Response('Sem permissão',{status:403});
  if(!payment.receiptBytes)return new Response('Sem comprovativo',{status:404});
  return new Response(new Uint8Array(payment.receiptBytes),{headers:{'Content-Type':payment.receiptMime||'application/octet-stream','Content-Disposition':'attachment; filename="comprovativo"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Erro ao consultar comprovativo',{status:500})}
}
