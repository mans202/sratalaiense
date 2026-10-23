import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/db';
import { currentUser } from '../../../../lib/session';

/** Read-only athlete profiles; guardian links are always resolved server-side. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Autenticação necessária' }, { status: 401 });
  if (user.role !== 'GUARDIAN') return NextResponse.json({ error: 'Acesso reservado a encarregados de educação' }, { status: 403 });

  const links = await prisma.guardianLink.findMany({
    where: { userId: user.id },
    select: {
      athlete: {
        select: {
          id: true, name: true, birthDate: true, jerseyNumber: true, biography: true, isActive: true,
          memberships: { select: { team: { select: { id: true, name: true, season: true } } } },
          evaluations: {
            where: { status: 'PUBLISHED' },
            select: { id: true, createdAt: true, teamId: true, observation: true, strengths: true, improvements: true, position: true, scores: { select: { criterion: true, score: true } } },
            orderBy: { createdAt: 'desc' }, take: 20,
          },
          matchStats: {
            select: { played: true, starter: true, minutes: true, goals: true, assists: true, match: { select: { id: true, kickoff: true, opponent: true, status: true, teamId: true } } },
            orderBy: { match: { kickoff: 'desc' } }, take: 30,
          },
          trainingAttendance: {
            select: { present: true, participation: true, minutes: true, training: { select: { id: true, startsAt: true, status: true, teamId: true } } },
            orderBy: { training: { startsAt: 'desc' } }, take: 30,
          },
        },
      },
    },
  });
  return NextResponse.json({ athletes: links.map(link => link.athlete) });
}
