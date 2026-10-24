import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '../../../lib/session';
import { prisma } from '../../../lib/db';
import { randomUUID } from 'node:crypto';
import {canPublishAnnouncement,validAnnouncement} from '../../../lib/notification-policy';

export async function GET() {
 const user=await currentUser();
 if(!user)return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 const notifications=await prisma.notification.findMany({where:{userId:user.id},include:{announcement:{select:{title:true,body:true,createdAt:true,team:{select:{name:true}}}}},orderBy:{createdAt:'desc'},take:100});
 return NextResponse.json({notifications});
}

export async function POST(req:NextRequest) {
 const user=await currentUser();
 if(!user)return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 if(!['ADMIN','COORDINATOR','COACH'].includes(user.role))return NextResponse.json({error:'Sem permissão para publicar avisos.'},{status:403});
 let data:unknown;try{data=await req.json()}catch{return NextResponse.json({error:'Pedido inválido.'},{status:400})}
 if(!data||typeof data!=='object')return NextResponse.json({error:'Pedido inválido.'},{status:400});
 const input=data as Record<string,unknown>;
 const title=typeof input.title==='string'?input.title.trim():'';
 const body=typeof input.body==='string'?input.body.trim():'';
 const teamId=typeof input.teamId==='string'?input.teamId:'';
 const all=input.audience==='ALL';
 if(!validAnnouncement(title,body)||(!all&&!teamId))return NextResponse.json({error:'Título, mensagem e equipa são obrigatórios.'},{status:400});
 if(all&&!canPublishAnnouncement(user.role,'ALL',false))return NextResponse.json({error:'Apenas administradores podem enviar avisos globais.'},{status:403});
 if(!all){const team=await prisma.team.findUnique({where:{id:teamId},select:{id:true}});if(!team)return NextResponse.json({error:'Equipa inválida.'},{status:400});if(user.role==='COACH'){const assigned=await prisma.coachAssignment.findUnique({where:{teamId_userId:{teamId,userId:user.id}}});if(!canPublishAnnouncement(user.role,'TEAM',Boolean(assigned)))return NextResponse.json({error:'Equipa não atribuída.'},{status:403})}}
 const recipients=await prisma.user.findMany({where:{isActive:true,...(all?{}:{OR:[{role:{in:['ADMIN','COORDINATOR']}},{coaches:{some:{teamId}}},{guardians:{some:{athlete:{memberships:{some:{teamId}}}}}}]})},select:{id:true}});
 const announcement=await prisma.announcement.create({data:{id:randomUUID(),title,body,authorId:user.id,teamId:all?null:teamId,audience:all?'ALL':'TEAM',notifications:{create:recipients.map(u=>({id:randomUUID(),userId:u.id}))}}});
 return NextResponse.json({id:announcement.id,recipientCount:recipients.length},{status:201});
}

export async function PATCH(req:NextRequest){
 const user=await currentUser();if(!user)return NextResponse.json({error:'Autenticação necessária.'},{status:401});
 let data:unknown;try{data=await req.json()}catch{return NextResponse.json({error:'Pedido inválido.'},{status:400})}
 const id=data&&typeof data==='object'&&'id'in data&&(data as {id?:unknown}).id;
 if(typeof id!=='string'||!id)return NextResponse.json({error:'Notificação inválida.'},{status:400});
 const result=await prisma.notification.updateMany({where:{id,userId:user.id},data:{readAt:new Date()}});
 return result.count?NextResponse.json({ok:true}):NextResponse.json({error:'Notificação não encontrada.'},{status:404});
}
