import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';
import { canAccessSportsAdministration } from '../../../../lib/sports-admin-access';
import { writeSportsAudit } from '../../../../lib/sports-audit';
import { parseServerPagination, serverPaginationMetadata } from '../../../../lib/server-pagination';

async function access(action: Action = 'VIEW') {
 const session = await sessionContext();
 if (!session || session.impersonator || !session.user.isActive || !canAccessSportsAdministration(session.user.role)) return null;
 if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null, canEdit: true, userId:session.user.id, role:'SUPER_ADMIN' };
 const scope = await currentClubScope(session.user.id);
 if (!scope || !await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'ATHLETES',action})) return null;
 const canEdit = action === 'VIEW' ? await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'ATHLETES',action:'UPDATE'}) : true;
 return { global: false, clubId: scope.clubId, canEdit, userId:session.user.id, role:scope.role };
}
const include={memberships:{include:{team:true}},guardians:{include:{user:{select:{id:true,name:true,email:true}}}}} as const;
function parseProfile(b:any,requiredName:boolean){
 const fullName=typeof b?.fullName==='string'?b.fullName.trim():typeof b?.name==='string'?b.name.trim():'';
 const displayName=typeof b?.displayName==='string'?b.displayName.trim():'';
 if((requiredName||b?.fullName!==undefined||b?.name!==undefined)&&(fullName.length<2||fullName.length>120))throw Error('Nome completo inválido (2 a 120 caracteres).');
 if(displayName.length>120)throw Error('Nome de utilização limitado a 120 caracteres.');
 const birthDate=b?.birthDate?new Date(String(b.birthDate)+'T12:00:00.000Z'):null;
 if(b?.birthDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate))||!birthDate||Number.isNaN(birthDate.getTime())||birthDate.toISOString().slice(0,10)!==b.birthDate||birthDate>new Date()))throw Error('Data de nascimento inválida.');
 const licenseNumber=typeof b?.licenseNumber==='string'?b.licenseNumber.trim():'';if(licenseNumber.length>60)throw Error('Número de licença demasiado longo.');
 const biography=typeof b?.biography==='string'?b.biography.trim():'';if(biography.length>2000)throw Error('Biografia limitada a 2000 caracteres.');
 const jerseyNumber=b?.jerseyNumber===null||b?.jerseyNumber===''||b?.jerseyNumber===undefined?null:Number(b.jerseyNumber);
 if(jerseyNumber!==null&&(!Number.isInteger(jerseyNumber)||jerseyNumber<0||jerseyNumber>99))throw Error('Número de camisola inválido (0 a 99).');
 const photoDataUrl=b?.photoDataUrl===undefined||b?.photoDataUrl===null||b?.photoDataUrl===''?null:b?.photoDataUrl;
 if(photoDataUrl!==null&&(typeof photoDataUrl!=='string'||photoDataUrl.length>350000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photoDataUrl)))throw Error('Fotografia inválida. Usa JPG, PNG ou WebP até 250 KB.');
 const guardianIds=b?.guardianIds;
 if(guardianIds!==undefined&&(!Array.isArray(guardianIds)||guardianIds.length>10||guardianIds.some((id:unknown)=>typeof id!=='string'||!id.trim()||id!==id.trim()||id.length>100)))throw Error('Encarregados de educação inválidos.');
 return {name:fullName,fullName,displayName:displayName||null,birthDate,licenseNumber:licenseNumber||null,biography:biography||null,jerseyNumber,photoDataUrl,guardianIds:guardianIds===undefined?undefined:[...new Set(guardianIds as string[])]};
}
async function guardianValid(ids:string[],clubId:string){if(!ids.length)return true;return await prisma.clubMembership.count({where:{clubId,userId:{in:ids},role:'GUARDIAN',isActive:true,club:{isActive:true},user:{isActive:true}}})===ids.length;}
export async function GET(request: NextRequest) {
 const scope = await access();
 if (!scope) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
 const params = request.nextUrl.searchParams;
 const search = params.get('q')?.trim().slice(0, 100) || '';
 const searchWhere: Prisma.AthleteWhereInput | null = search ? {
  OR: [
   { name: { contains: search, mode: 'insensitive' } },
   { fullName: { contains: search, mode: 'insensitive' } },
   { displayName: { contains: search, mode: 'insensitive' } },
  ],
 } : null;
 const athleteWhere: Prisma.AthleteWhereInput = scope.global ? {} : {
  clubId: scope.clubId!,
  ...(scope.role === 'COACH' ? { memberships: { some: { team: { coaches: { some: { userId: scope.userId } } } } } } : {}),
  ...(scope.role === 'GUARDIAN' ? { guardians: { some: { userId: scope.userId } } } : {}),
 };
 const scopedInclude = scope.role === 'COACH'
  ? { ...include, memberships: { where: { team: { coaches: { some: { userId: scope.userId! } } } }, include: { team: true } } }
  : include;
 const guardianWhere: Prisma.UserWhereInput = {
  role: 'GUARDIAN',
  isActive: true,
  ...(scope.global ? {} : { clubMemberships: { some: { clubId: scope.clubId!, isActive: true } } }),
  ...(scope.role === 'COACH' ? {
   guardians: {
    some: {
     athlete: {
      memberships: {
       some: { team: { coaches: { some: { userId: scope.userId! } } } },
      },
     },
    },
   },
  } : {}),
 };

 if (params.get('mode') === 'options') {
  const teamId = params.get('teamId');
  if (!teamId) return NextResponse.json({ error: 'teamId obrigatório' }, { status: 400 });
  if (!scope.global && !await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'ATHLETES', action: 'CREATE' })) {
   return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const team = await prisma.team.findFirst({
   where: { id: teamId, ...(scope.global ? {} : { clubId: scope.clubId! }) },
   select: { id: true, clubId: true },
  });
  if (!team?.clubId) return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
  if (!scope.global && !await canPerformClubAction({ userId: scope.userId, clubId: team.clubId, role: scope.role, area: 'TEAMS', action: 'CREATE', teamId })) {
   return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const optionsWhere: Prisma.AthleteWhereInput = {
   AND: [
    athleteWhere,
    { clubId: team.clubId, isActive: true, memberships: { none: { teamId } } },
    ...(searchWhere ? [searchWhere] : []),
   ],
  };
  const athletes = await prisma.athlete.findMany({
   where: optionsWhere,
   select: { id: true, name: true, fullName: true, displayName: true },
   orderBy: [{ name: 'asc' }, { id: 'asc' }],
   take: 50,
  });
  return NextResponse.json({ athletes });
 }

 const requested = parseServerPagination(params, { defaultPageSize: 25, maxPageSize: 100 });
 const teamFilter = params.get('teamId');
 const statusParam = params.get('status');
 const statusFilter = statusParam === 'active' ? true : statusParam === 'inactive' ? false : undefined;
 const where: Prisma.AthleteWhereInput = {
  AND: [
   athleteWhere,
   ...(teamFilter === 'none' ? [{ memberships: { none: {} } } as Prisma.AthleteWhereInput] : teamFilter ? [{ memberships: { some: { teamId: teamFilter } } } as Prisma.AthleteWhereInput] : []),
   ...(statusFilter === undefined ? [] : [{ isActive: statusFilter }]),
   ...(searchWhere ? [searchWhere] : []),
  ],
 };
 const sortBy = params.get('sortBy') === 'status' ? 'status' : 'name';
 const direction = params.get('direction') === 'desc' ? 'desc' : 'asc';
 const orderBy: Prisma.AthleteOrderByWithRelationInput[] = sortBy === 'status'
  ? [{ isActive: direction }, { name: 'asc' }, { id: 'asc' }]
  : [{ name: direction }, { id: 'asc' }];

 const [total, activeCount, inactiveCount] = await Promise.all([
  prisma.athlete.count({ where }),
  prisma.athlete.count({ where: athleteWhere ? { AND: [athleteWhere, { isActive: true }] } : { isActive: true } }),
  prisma.athlete.count({ where: athleteWhere ? { AND: [athleteWhere, { isActive: false }] } : { isActive: false } }),
 ]);
 const totalPages = Math.max(1, Math.ceil(total / requested.pageSize));
 const page = Math.min(requested.page, totalPages);
 const [athletes, guardians] = await Promise.all([
  prisma.athlete.findMany({
   where,
   include: scopedInclude,
   orderBy,
   skip: (page - 1) * requested.pageSize,
   take: requested.pageSize,
  }),
  prisma.user.findMany({
   where: guardianWhere,
   select: { id: true, name: true, email: true },
   orderBy: [{ name: 'asc' }, { id: 'asc' }],
   take: 100,
  }),
 ]);
 const clubIds = [...new Set(athletes.map(a => a.clubId).filter((id): id is string => Boolean(id)))];
 const clubs = clubIds.length ? await prisma.club.findMany({ where: { id: { in: clubIds } }, select: { id: true, name: true } }) : [];
 const clubNameById = new Map(clubs.map(c => [c.id, c.name]));
 const result = athletes.map(a => ({ ...a, clubName: a.clubId ? clubNameById.get(a.clubId) || null : null }));
 return NextResponse.json({
  athletes: result,
  guardians,
  role: scope.role,
  canCreate: scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'ATHLETES', action: 'CREATE' }),
  canEdit: scope.canEdit,
  canDelete: scope.global || await canPerformClubAction({ userId: scope.userId, clubId: scope.clubId!, role: scope.role, area: 'ATHLETES', action: 'DELETE' }),
  stats: { total: activeCount + inactiveCount, active: activeCount, inactive: inactiveCount },
  pagination: serverPaginationMetadata(page, requested.pageSize, total),
 });
}

export async function POST(req:NextRequest){
 const scope=await access('CREATE');if(!scope)return NextResponse.json({error:'Acesso negado'},{status:403});
 try{
  const b=await req.json();const p=parseProfile(b,true);const ids=p.guardianIds||[];
  if(scope.global)return NextResponse.json({error:'Seleciona um clube para criar o atleta.'},{status:400});
  if(!await guardianValid(ids,scope.clubId!))return NextResponse.json({error:'Encarregado de educação não encontrado ou sem perfil GUARDIAN.'},{status:400});
  const teamId=typeof b?.teamId==='string'?b.teamId.trim():'';
  if(scope.role==='COACH'&&!teamId)return NextResponse.json({error:'Seleciona o teu escalão antes de criar o atleta.'},{status:400});
  if(teamId){
   const team=await prisma.team.findFirst({where:{id:teamId,clubId:scope.clubId},select:{id:true}});
   if(!team)return NextResponse.json({error:'Escalão/equipa não encontrado neste clube.'},{status:404});
   if(!await canPerformClubAction({userId:scope.userId!,clubId:scope.clubId,role:scope.role!,area:'TEAMS',action:'CREATE',teamId}))return NextResponse.json({error:'Só podes associar atletas às equipas que te estão atribuídas.'},{status:403});
  }
  const athlete=await prisma.$transaction(async tx=>{
   const created=await tx.athlete.create({data:{clubId:scope.clubId,name:p.fullName,fullName:p.fullName,displayName:p.displayName,birthDate:p.birthDate,licenseNumber:p.licenseNumber,biography:p.biography,jerseyNumber:p.jerseyNumber,photoDataUrl:p.photoDataUrl,guardians:{create:ids.map(userId=>({user:{connect:{id:userId}}}))}},include});
   if(teamId)await tx.teamMembership.create({data:{teamId,athleteId:created.id}});
   await writeSportsAudit(tx,{clubId:created.clubId??scope.clubId??null,actorId:scope.userId!,entityType:'ATHLETE',entityId:created.id,action:'CREATED',after:{name:created.name,teamId:teamId||null,guardianCount:ids.length},metadata:{role:scope.role}});
   return created;
  });
  return NextResponse.json({athlete},{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400});}
}
export async function PATCH(req:NextRequest){
 const scope=await access('UPDATE');if(!scope)return NextResponse.json({error:'Acesso negado'},{status:403});
 try{
  const b=await req.json();const id=typeof b?.id==='string'?b.id.trim():'';
  if(!id||id.length>100)return NextResponse.json({error:'Atleta inválido'},{status:400});
  const old=await prisma.athlete.findFirst({where:{
   id,
   ...(scope.global?{}:{clubId:scope.clubId!}),
   ...(scope.role==='COACH'?{memberships:{some:{team:{coaches:{some:{userId:scope.userId!}}}}}}:{})
  }});
  if(!old)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
  const p=parseProfile(b,true);const ids=p.guardianIds;
  if(ids&&(!old.clubId || !await guardianValid(ids,old.clubId)))return NextResponse.json({error:'Encarregado de educação não encontrado ou sem perfil GUARDIAN.'},{status:400});
  const updateInclude=scope.role==='COACH'?{...include,memberships:{where:{team:{coaches:{some:{userId:scope.userId!}}}},include:{team:true}}}:include;
  const legacyNameOnly=b?.fullName===undefined&&b?.name!==undefined;
  const updateData={
   ...(b?.fullName!==undefined||b?.name!==undefined?{name:p.fullName,fullName:p.fullName}:{}),
   ...(b?.displayName!==undefined||legacyNameOnly?{displayName:legacyNameOnly?null:p.displayName}:{}),
   ...(b?.birthDate!==undefined?{birthDate:p.birthDate}:{}),
   ...(b?.licenseNumber!==undefined?{licenseNumber:p.licenseNumber}:{}),
   ...(b?.biography!==undefined?{biography:p.biography}:{}),
   ...(b?.jerseyNumber!==undefined?{jerseyNumber:p.jerseyNumber}:{}),
   ...(b?.photoDataUrl!==undefined?{photoDataUrl:p.photoDataUrl}:{}),
   ...(ids?{guardians:{deleteMany:{},create:ids.map(userId=>({user:{connect:{id:userId}}}))}}:{})
  };
  const athlete=await prisma.$transaction(async tx=>{
   const updated=await tx.athlete.update({where:{id},data:updateData,include:updateInclude});
   await writeSportsAudit(tx,{clubId:old.clubId??scope.clubId??null,actorId:scope.userId!,entityType:'ATHLETE',entityId:id,action:'UPDATED',before:{name:old.name,displayName:old.displayName,isActive:old.isActive},after:{name:updated.name,displayName:updated.displayName,isActive:updated.isActive},metadata:{changedFields:Object.keys(updateData),role:scope.role}});
   return updated;
  });
  return NextResponse.json({athlete});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Dados inválidos'},{status:400});}
}

export async function DELETE(req:NextRequest){
 const scope=await access('DELETE');if(!scope)return NextResponse.json({error:'Acesso negado'},{status:403});
 const b=await req.json().catch(()=>null);
 const id=typeof b?.id==='string'?b.id.trim():'';
 if(!id||id.length>100)return NextResponse.json({error:'Atleta inválido'},{status:400});
 const athlete=await prisma.athlete.findFirst({where:{id,...(scope.global?{}:{clubId:scope.clubId!})},select:{id:true,name:true,clubId:true,memberships:{select:{teamId:true}}}});
 if(!athlete)return NextResponse.json({error:'Atleta não encontrado'},{status:404});
 let outcome:{deleted:boolean;dependencies:Record<string,number>};
 try{
  outcome=await prisma.$transaction(async tx=>{
   const [evaluations,matches,attendance,charges,recurrences,deliveries,documents]=await Promise.all([
    tx.evaluation.count({where:{athleteId:id}}),
    tx.matchPlayerStat.count({where:{athleteId:id}}),
    tx.trainingAttendance.count({where:{athleteId:id}}),
    tx.financeCharge.count({where:{athleteId:id}}),
    tx.financeRecurrence.count({where:{athleteId:id}}),
    tx.equipmentDelivery.count({where:{athleteId:id}}),
    tx.athleteDocument.count({where:{athleteId:id}})
   ]);
   const dependencies={evaluations,matches,attendance,charges,recurrences,deliveries,documents};
   if(Object.values(dependencies).some(value=>value>0))return {deleted:false,dependencies};
   await tx.teamMembership.deleteMany({where:{athleteId:id}});
   await tx.guardianLink.deleteMany({where:{athleteId:id}});
   await tx.athlete.delete({where:{id}});
   await writeSportsAudit(tx,{clubId:athlete.clubId??scope.clubId??null,actorId:scope.userId!,entityType:'ATHLETE',entityId:id,action:'PERMANENTLY_DELETED',before:{id:athlete.id,name:athlete.name},after:{deleted:true,permanent:true},metadata:{role:scope.role,teamIds:athlete.memberships.map(m=>m.teamId),dependencies}});
   return {deleted:true,dependencies};
  });
 }catch{
  return NextResponse.json({error:'O atleta tem associações ou registos que impedem a eliminação. Atualiza a página e consulta as dependências antes de tentar novamente.'},{status:409});
 }
 if(!outcome.deleted)return NextResponse.json({error:'Não é possível eliminar este atleta porque existem registos históricos associados. Desativa o atleta para preservar o histórico.',dependencies:outcome.dependencies},{status:409});
 return NextResponse.json({success:true,deletedId:id});
}
