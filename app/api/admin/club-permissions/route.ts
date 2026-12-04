import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { ACTIONS, AREAS, ROLES, defaultPermission, effectivePermission } from '../../../../lib/club-permissions';

const denied=()=>NextResponse.json({error:'Acesso negado'},{status:403});
const itemSchema=z.object({role:z.enum(ROLES),area:z.enum(AREAS),action:z.enum(ACTIONS),allowed:z.boolean()});
async function principal(req:NextRequest) {
 const session=await sessionContext();
 if(!session||session.impersonator)return null;
 const requested=req.nextUrl.searchParams.get('clubId')||'';
 if(session.user.role==='SUPER_ADMIN')return requested?{user:session.user,clubId:requested,role:'SUPER_ADMIN'}:null;
 const scope=await currentClubScope(session.user.id);
 if(!scope||scope.role!=='CLUB_MANAGER'||(requested&&requested!==scope.clubId))return null;
 return {user:session.user,clubId:scope.clubId,role:scope.role};
}
export async function GET(req:NextRequest) {
 const p=await principal(req); if(!p)return denied();
 const club=await prisma.club.findFirst({where:{id:p.clubId,isActive:true},select:{id:true,name:true}});
 if(!club)return denied();
 const [rules,audit]=await Promise.all([
  prisma.clubPermission.findMany({where:{clubId:p.clubId},select:{role:true,area:true,action:true,allowed:true}}),
  prisma.clubPermissionAudit.findMany({where:{clubId:p.clubId},orderBy:{createdAt:'desc'},take:50,include:{actor:{select:{name:true,email:true}}}}),
 ]);
 const overrides=new Map(rules.map(x=>[`${x.role}:${x.area}:${x.action}`,x.allowed]));
 const permissions=ROLES.flatMap(role=>AREAS.flatMap(area=>ACTIONS.map(action=>({role,area,action,allowed:effectivePermission(role,area,action,overrides.get(role+':'+area+':'+action)),locked:role==='GUARDIAN'&&!defaultPermission(role,area,action)}))));
 return NextResponse.json({club,permissions,audit});
}
export async function PUT(req:NextRequest) {
 const p=await principal(req); if(!p||!['CLUB_MANAGER','SUPER_ADMIN'].includes(p.role))return denied();
 const body=await req.json().catch(()=>null);
 const parsed=z.array(itemSchema).max(ROLES.length*AREAS.length*ACTIONS.length).safeParse(body?.permissions);
 if(!parsed.success)return NextResponse.json({error:'Matriz inválida'},{status:400});
 const seen=new Set<string>();
 for(const x of parsed.data){
  const key=`${x.role}:${x.area}:${x.action}`;
  if(seen.has(key))return NextResponse.json({error:'Permissão repetida'},{status:400});
  seen.add(key);
  if(x.role==='CLUB_MANAGER'&&x.area==='CLUB_SETTINGS'&&x.action==='MANAGE'&&!x.allowed)return NextResponse.json({error:'O responsável tem de manter acesso à gestão do clube'},{status:409});
  if(x.role==='GUARDIAN'&&x.allowed&&!defaultPermission('GUARDIAN',x.area,x.action))return NextResponse.json({error:'O perfil de encarregado não pode receber permissões de administração ou gestão.'},{status:409});
 }
 const oldRows=await prisma.clubPermission.findMany({where:{clubId:p.clubId}});
 const old=new Map(oldRows.map(x=>[`${x.role}:${x.area}:${x.action}`,x.allowed]));
 const changed=parsed.data.filter(x=>old.get(`${x.role}:${x.area}:${x.action}`)!==x.allowed);
 await prisma.$transaction(async tx=>{for(const x of changed){
  const previous=old.get(`${x.role}:${x.area}:${x.action}`)??defaultPermission(x.role,x.area,x.action);
  await tx.clubPermission.upsert({where:{clubId_role_area_action:{clubId:p.clubId,role:x.role,area:x.area,action:x.action}},create:{clubId:p.clubId,role:x.role,area:x.area,action:x.action,allowed:x.allowed},update:{allowed:x.allowed}});
  await tx.clubPermissionAudit.create({data:{clubId:p.clubId,actorId:p.user.id,role:x.role,area:x.area,action:x.action,previous,next:x.allowed}});
 }});
 return NextResponse.json({ok:true,changed:changed.length});
}
