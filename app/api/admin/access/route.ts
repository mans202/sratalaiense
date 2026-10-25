import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {currentUser} from '../../../../lib/session';
export async function PATCH(req:NextRequest){
 const admin=await currentUser();
 if(!admin||!['ADMIN','COORDINATOR', 'ADMINISTRATIVE'].includes(admin.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const b=await req.json().catch(()=>null);
 if(!b||!['user','athlete'].includes(b.type)||typeof b.id!=='string'||b.id.length>100||typeof b.isActive!=='boolean')return NextResponse.json({error:'Pedido inválido'},{status:400});
 if(b.type==='user'){
  const target=await prisma.user.findUnique({where:{id:b.id},select:{id:true,role:true,isActive:true}});
  if(!target)return NextResponse.json({error:'Utilizador não encontrado'},{status:404});
  if(target.role!=='GUARDIAN')return NextResponse.json({error:'Esta ação está disponível apenas para encarregados de educação'},{status:403});
  if(target.id===admin.id)return NextResponse.json({error:'Não podes alterar o teu próprio acesso'},{status:403});
  const user=await prisma.user.update({where:{id:b.id},data:{isActive:b.isActive},select:{id:true,isActive:true}});
  return NextResponse.json({user});
 }
 const old=await prisma.athlete.findUnique({where:{id:b.id},select:{id:true}});
 if(!old)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
 const athlete=await prisma.athlete.update({where:{id:b.id},data:{isActive:b.isActive},select:{id:true,isActive:true}});
 return NextResponse.json({athlete});
}
