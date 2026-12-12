import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/db';

const principles = {
  offensiveOrganization: 'Criar largura.',
  defensiveTransition: 'Reagir à perda.',
  defensiveOrganization: 'Fechar o corredor central.',
  offensiveTransition: 'Progredir rapidamente.',
  offensiveSetPieces: 'Atacar primeiro poste.',
  defensiveSetPieces: 'Defender zona.',
};

test.describe('v1.0 — âmbito de equipa na estratégia e convocatórias', () => {
  test('treinador só consulta e convoca atletas de equipas que lhe estão atribuídas', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A fixture escreve na base sintética e corre uma vez.');
    test.skip(process.env.SRA_EVALUATION_SCOPE_E2E !== 'true', 'Requer a fixture isolada de equipas do mesmo clube.');

    const [matchTeam, unassignedTeam] = await Promise.all([
      prisma.team.findUnique({ where: { id: 'team-a' }, select: { id: true, clubId: true, season: true } }),
      prisma.team.findUnique({ where: { id: 'team-c' }, select: { id: true, clubId: true, season: true } }),
    ]);
    test.skip(!matchTeam?.clubId || !unassignedTeam?.clubId || matchTeam.clubId !== unassignedTeam.clubId,
      'Requer duas equipas do mesmo clube no fixture de teste.');

    const suffix = randomUUID().slice(0, 8);
    const assignedTeamId = 'strategy-scope-assigned-' + suffix;
    const assignedAthleteId = 'strategy-scope-allowed-' + suffix;
    const unassignedAthleteId = 'strategy-scope-denied-' + suffix;
    const matchIdOpponent = 'Adversário estratégia ' + suffix;

    await prisma.team.create({
      data: { id: assignedTeamId, name: 'Equipa atribuída ' + suffix, season: matchTeam!.season, clubId: matchTeam!.clubId },
    });
    await prisma.athlete.createMany({
      data: [
        { id: assignedAthleteId, name: 'Atleta escalão atribuído ' + suffix, clubId: matchTeam!.clubId },
        { id: unassignedAthleteId, name: 'Atleta escalão não atribuído ' + suffix, clubId: matchTeam!.clubId },
      ],
    });
    await prisma.teamMembership.createMany({
      data: [
        { teamId: assignedTeamId, athleteId: assignedAthleteId },
        { teamId: unassignedTeam!.id, athleteId: unassignedAthleteId },
      ],
    });
    await prisma.coachAssignment.create({ data: { userId: 'test-coach', teamId: assignedTeamId } });

    await page.goto('/__test__/session?role=COACH&club=A');

    const rosterResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10');
    expect(rosterResponse.status(), await rosterResponse.text()).toBe(200);
    const roster = await rosterResponse.json();
    const rosterIds = new Set((roster.athletes as { id: string }[]).map(athlete => athlete.id));
    expect(rosterIds.has(assignedAthleteId)).toBe(true);
    expect(rosterIds.has(unassignedAthleteId)).toBe(false);

    const created = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: matchIdOpponent,
        kickoff: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: 'SCHEDULED',
        isHome: true,
        durationMinutes: 90,
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    const matchId = (await created.json()).match.id as string;

    const strategyFor = (athleteId: string) => ({
      tacticalGameModelId: null,
      formation: '4-3-3',
      notes: '',
      principles,
      calledUpAthleteIds: [athleteId],
      startingAthleteIds: [athleteId],
      positions: [{ athleteId, x: 50, y: 50 }],
      drawings: [],
    });

    const allowed = await page.request.patch('/api/matches', {
      data: {
        id: matchId,
        action: 'strategy',
        strategy: strategyFor(assignedAthleteId),
        sourceTeamIds: { [assignedAthleteId]: assignedTeamId },
      },
    });
    expect(allowed.status(), await allowed.text()).toBe(200);

    const denied = await page.request.patch('/api/matches', {
      data: {
        id: matchId,
        action: 'strategy',
        strategy: strategyFor(unassignedAthleteId),
        sourceTeamIds: { [unassignedAthleteId]: unassignedTeam!.id },
      },
    });
    expect(denied.status(), await denied.text()).toBe(403);

    const persistedResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10');
    expect(persistedResponse.status(), await persistedResponse.text()).toBe(200);
    const persisted = await persistedResponse.json();
    const savedMatch = persisted.matches.find((item: { id: string }) => item.id === matchId);
    expect(savedMatch.strategy.calledUpAthleteIds).toEqual([assignedAthleteId]);
  });
});
