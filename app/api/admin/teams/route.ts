import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { sessionContext } from '../../../../lib/session';
import { currentClubScope } from '../../../../lib/tenant-context';
import { canPerformClubAction, type Action } from '../../../../lib/club-permissions';
import { isValidSportsSeason } from '../../../../lib/sports-season';

async function access(action: Action = 'VIEW') {
 const session = await sessionContext();
 if (!session || session.impersonator || !session.user.isActive) return null;
 if (session.user.role === 'SUPER_ADMIN') return { global: true, clubId: null, canEdit: true, role: 'SUPER_ADMIN', userId: session.user.id };
 const scope = await currentClubScope(session.user.id);
 if (!scope || !await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action})) return null;
 const canEdit = action === 'VIEW' ? await canPerformClubAction({userId:session.user.id,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'UPDATE'}) : true;
 return { global: false, clubId: scope.clubId, canEdit, role: scope.role, userId: session.user.id };
}

export async function GET() {
  const scope = await access('VIEW');
  if (!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const where = scope.global ? {} : {
    clubId: scope.clubId!,
    ...(scope.role === 'COACH' ? { coaches: { some: { userId: scope.userId } } } : {}),
    ...(scope.role === 'GUARDIAN' ? { members: { some: { athlete: { guardians: { some: { userId: scope.userId } } } } } } : {}),
  };
  const teams = await prisma.team.findMany({where,include:{_count:{select:{members:true,coaches:true}}},orderBy:[{season:'desc'},{name:'asc'}]});
  const clubIds = [...new Set(teams.map(team => team.clubId).filter((id): id is string => Boolean(id)))];
  const clubs = clubIds.length ? await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}) : [];
  const clubNameById = new Map(clubs.map(club => [club.id, club.name]));
  const teamsWithClub = teams.map(team => ({
    ...team,
    clubName: team.clubId ? clubNameById.get(team.clubId) || 'Clube não encontrado' : 'Clube por associar',
  }));
  const canCreate = scope.global || await canPerformClubAction({userId:scope.userId,clubId:scope.clubId,role:scope.role,area:'TEAMS',action:'CREATE'});
  return NextResponse.json({teams:teamsWithClub,canEdit:scope.canEdit,canCreate});
}
export async function POST(req:NextRequest) {
  const scope=await access('CREATE');
  if(!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  if(!name||name.length>100||!isValidSportsSeason(season)) return NextResponse.json({error:'Nome ou época inválidos (ex.: 2026/2027)'},{status:400});
  if (scope.global) return NextResponse.json({error:'Seleciona um clube para criar a equipa.'},{status:400});
  const sportsSeason = await prisma.sportsSeason.findUnique({ where: { clubId_label: { clubId: scope.clubId!, label: season } } });
  const team=await prisma.$transaction(async tx=>{
    const created=await tx.team.create({data:{name,season,clubId:scope.clubId,sportsSeasonId:sportsSeason?.id ?? null}});
    if(scope.role==='COACH') await tx.coachAssignment.create({data:{teamId:created.id,userId:scope.userId}});
    return created;
  });
  return NextResponse.json({team},{status:201});
}
export async function PATCH(req:NextRequest) {
  const scope=await access('UPDATE');
  if(!scope) return NextResponse.json({error:'Acesso negado'},{status:403});
  const b=await req.json().catch(()=>null);
  const id=typeof b?.id==='string'?b.id:'';
  const name=typeof b?.name==='string'?b.name.trim():'';
  const season=typeof b?.season==='string'?b.season.trim():'';
  if(!id||!name||name.length>100||!isValidSportsSeason(season)) return NextResponse.json({error:'Dados inválidos'},{status:400});
  const found=await prisma.team.findUnique({where:{id}});
  if(!found || (!scope.global && found.clubId !== scope.clubId))return NextResponse.json({error:'Equipa não encontrada'},{status:404});
  const sportsSeason = found.clubId ? await prisma.sportsSeason.findUnique({ where: { clubId_label: { clubId: found.clubId, label: season } } }) : null;
  return NextResponse.json({team:await prisma.team.update({where:{id},data:{name,season,sportsSeasonId:sportsSeason?.id ?? null}})});
}