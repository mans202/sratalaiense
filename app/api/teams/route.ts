import { NextResponse } from 'next/server';
import { sessionContext } from '../../../lib/session';
import { prisma } from '../../../lib/db';
import { currentClubScope } from '../../../lib/tenant-context';
import { canPerformClubAction } from '../../../lib/club-permissions';

/**
 * Club membership is mandatory for non-global administrators, regardless of
 * SRA_MULTICLUB_ENABLED. That flag must not disable authorization.
 */
export async function GET() {
  const session = await sessionContext();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const { user, impersonator } = session;
  if (user.role === 'SUPER_ADMIN' && !impersonator) {
    const teams = await prisma.team.findMany({
      select: { id: true, name: true, season: true, clubId: true }, orderBy: [{season:'desc'}, {name: 'asc'}],
    });
    const clubIds=[...new Set(teams.map(team=>team.clubId).filter((id):id is string=>!!id))];
    const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}):[];
    const clubNames=new Map(clubs.map(club=>[club.id,club.name]));
    return NextResponse.json({ teams: teams.map(team=>({...team,clubName:(team.clubId?clubNames.get(team.clubId):undefined)||'Clube por associar'})) });
  }
  const scope = await currentClubScope(user.id);
  if (!scope) return NextResponse.json({ error: 'Clube não autorizado' }, { status: 403 });
  if (!await canPerformClubAction({ userId: user.id, clubId: scope.clubId, role: scope.role, area: 'TEAMS', action: 'VIEW' }))
    return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  const teams = await prisma.team.findMany({
    where: {
      clubId: scope.clubId,
      ...(scope.role === 'COACH' ? { coaches: { some: { userId: user.id } } } : {}),
      ...(scope.role === 'GUARDIAN' ? { members: { some: { athlete: { guardians: { some: { userId: user.id } } } } } } : {}),
    },
    select: { id: true, name: true, season: true, clubId: true }, orderBy: [{season:'desc'}, {name: 'asc'}],
  });
  const clubIds=[...new Set(teams.map(team=>team.clubId).filter((id):id is string=>!!id))];
  const clubs=clubIds.length?await prisma.club.findMany({where:{id:{in:clubIds}},select:{id:true,name:true}}):[];
  const clubNames=new Map(clubs.map(club=>[club.id,club.name]));
  return NextResponse.json({ teams: teams.map(team=>({...team,clubName:(team.clubId?clubNames.get(team.clubId):undefined)||'Clube por associar'})) });
}
