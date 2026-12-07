import {NextRequest,NextResponse} from 'next/server';
import {prisma} from '../../../../lib/db';
import {currentUser,sessionContext} from '../../../../lib/session';
import {currentClubScope} from '../../../../lib/tenant-context';
import {canPerformClubAction} from '../../../../lib/club-permissions';
import {writeSportsAudit} from '../../../../lib/sports-audit';
import {canManageAthleteStatus} from '../../../../lib/v055-policies';
export async function PATCH(req:NextRequest){
 const admin=await currentUser();
 if(!admin||!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH'].includes(admin.role))return NextResponse.json({error:'Acesso negado'},{status:403});
 const session=await sessionContext();
 if(session?.impersonator)return NextResponse.json({error:'Operação indisponível durante impersonação'},{status:403});
 const globalAdmin=admin.role==='SUPER_ADMIN';
 const scope=globalAdmin?null:await currentClubScope(admin.id);
 if(!globalAdmin&&!scope)return NextResponse.json({error:'Clube não autorizado'},{status:403});
 const b=await req.json().catch(()=>null);
 if(!b||!['user','athlete'].includes(b.type)||typeof b.id!=='string'||b.id.length>100||typeof b.isActive!=='boolean')return NextResponse.json({error:'Pedido inválido'},{status:400});
 if(b.type==='user'&&admin.role==='COACH')return NextResponse.json({error:'Acesso negado'},{status:403});
 if(b.type==='athlete'&&!['SUPER_ADMIN','CLUB_MANAGER','ADMIN','COORDINATOR','COACH'].includes(admin.role))return NextResponse.json({error:'Este perfil não pode desativar ou reativar atletas.'},{status:403});
 if(!globalAdmin&&!await canPerformClubAction({userId:admin.id,clubId:scope!.clubId,role:scope!.role,area:b.type==='user'?'USERS':'ATHLETES',action:'UPDATE'}))return NextResponse.json({error:'Sem permissão'},{status:403});
 if(b.type==='user'){
  const target=await prisma.user.findUnique({where:{id:b.id},select:{id:true,role:true,isActive:true}});
  if(!target)return NextResponse.json({error:'Utilizador não encontrado'},{status:404});
  if(target.role!=='GUARDIAN')return NextResponse.json({error:'Esta ação está disponível apenas para encarregados de educação'},{status:403});
  if(scope&&await prisma.clubMembership.count({where:{clubId:scope.clubId,userId:target.id,isActive:true}})===0)return NextResponse.json({error:'Utilizador não encontrado'},{status:404});
  if(scope&&await prisma.clubMembership.count({where:{userId:target.id,isActive:true}})>1)return NextResponse.json({error:'Conta partilhada entre clubes; gestão global necessária'},{status:409});
  if(target.id===admin.id)return NextResponse.json({error:'Não podes alterar o teu próprio acesso'},{status:403});
  const user=await prisma.$transaction(async tx=>{
   const updated=await tx.user.update({where:{id:b.id},data:{isActive:b.isActive},select:{id:true,isActive:true}});
   await writeSportsAudit(tx,{clubId:scope?.clubId??null,actorId:admin.id,entityType:'USER',entityId:b.id,action:b.isActive?'REACTIVATED':'DEACTIVATED',before:{role:target.role,isActive:target.isActive},after:{role:target.role,isActive:updated.isActive},metadata:{scope:globalAdmin?'global':'club'}});
   return updated;
  });
  return NextResponse.json({user});
 }
 const old=await prisma.athlete.findFirst({where:{id:b.id,...(scope?{clubId:scope.clubId}:{})},select:{id:true,name:true,isActive:true,clubId:true,memberships:{select:{teamId:true,team:{select:{id:true,clubId:true,coaches:{select:{userId:true}}}}}}}});
 if(!old)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
 if(!canManageAthleteStatus(admin.role as import('../../../../lib/v055-policies').V055Role,admin.role==='COACH'&&old.memberships.some(m=>m.team.clubId===scope?.clubId&&m.team.coaches.some(c=>c.userId===admin.id))))
  return NextResponse.json({error:'Só podes alterar o estado de atletas dos teus escalões.'},{status:403});
 if(old.isActive===b.isActive)return NextResponse.json({athlete:{id:old.id,isActive:old.isActive}});
 const athlete=await prisma.$transaction(async tx=>{
  const updated=await tx.athlete.update({where:{id:b.id},data:{isActive:b.isActive},select:{id:true,isActive:true}});
  await writeSportsAudit(tx,{clubId:old.clubId??scope?.clubId??null,actorId:admin.id,entityType:'ATHLETE',entityId:old.id,action:b.isActive?'REACTIVATED':'DEACTIVATED',before:{isActive:old.isActive,name:old.name},after:{isActive:updated.isActive,name:old.name},metadata:{role:admin.role,teamIds:old.memberships.map(m=>m.teamId)}});
  return updated;
 });
 return NextResponse.json({athlete});
}
