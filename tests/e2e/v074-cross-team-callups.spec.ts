import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/db';
import { evaluationCriteria } from '../../lib/evaluation-criteria';

test.describe('v0.74 — convocatórias inter-escalões', () => {
  test('permite convocar um atleta de outro escalão do mesmo clube sem alterar a origem', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH&club=A');

    const team = {
      id: 'team-infantis', name: 'Infantis A', season: '2026/2027',
      clubId: 'club-a', clubName: 'SR Atalaiense', clubLogoUrl: null,
    };
    const match = {
      id: 'match-infantis', teamId: team.id, opponent: 'Adversário',
      opponentClubId: null, competitionId: null, roundId: null, durationMinutes: 90,
      ownGoalsFor: 0, competition: null, round: null, venue: null,
      kickoff: '2026-12-10T10:00:00.000Z', isHome: true, status: 'SCHEDULED',
      goalsFor: null, goalsAgainst: null, sheetStatus: 'OPEN', archivedAt: null,
      materialChecklist: null, collectiveReport: null, strategy: null,
      canManageReport: true, players: [],
    };
    const athlete = {
      id: 'athlete-juliao', name: 'Julio Apelido Oficial', fullName: 'Julio Apelido Oficial', displayName: 'Julião',
      jerseyNumber: 8, isActive: true,
      memberships: [{
        teamId: 'team-benjamins-a',
        team: { id: 'team-benjamins-a', name: 'Benjamins A', season: '2026/2027', clubId: 'club-a' },
      }],
    };
    let saved: Record<string, unknown> | null = null;

    await page.route('**/api/matches**', async route => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            matches: [match], archivedMatches: [], teams: [team], athletes: [athlete],
            lifecyclePermissions: { close: true, reopen: true, archive: true, restore: true },
          }),
        });
        return;
      }
      saved = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ player: saved }) });
    });
    await page.route('**/api/competitions', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ competitions: [], venues: [] }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [] }),
    }));
    await page.route('**/api/match-stats**', route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ stats: [], summary: null }),
    }));

    await page.goto('/jogos');
    await page.getByRole('button', { name: /Adversário/ }).click();
    await page.getByRole('button', { name: 'Convocatória e registos' }).click();

    const player = page.locator('form.matches-player-editor').filter({ hasText: 'Julião' });
    await expect(player).toContainText('Julião');
    await expect(player.getByLabel('Escalão de origem')).toHaveValue('team-benjamins-a');
    await expect(player.getByLabel('Escalão de origem')).toContainText('Benjamins A');
    await player.getByLabel('Convocado').check();
    await player.getByRole('button', { name: 'Guardar' }).click();

    await expect.poll(() => saved).toMatchObject({
      id: 'match-infantis',
      action: 'player',
      athleteId: 'athlete-juliao',
      sourceTeamId: 'team-benjamins-a',
      calledUp: true,
    });
  });

  test('treinador convoca atletas de outros escalões do mesmo clube na equipa atribuída', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A fixture escreve na base sintética e corre uma vez.');
    const matchTeam = await prisma.team.findUnique({ where: { id: 'team-a' }, select: { id: true, clubId: true, season: true } });
    expect(matchTeam?.clubId).toBeTruthy();

    const suffix = randomUUID().slice(0, 8);
    const assignedTeamId = 'callup-assigned-' + suffix;
    const unassignedTeamId = 'callup-unassigned-' + suffix;
    const assignedAthleteIds = Array.from({ length: 30 }, (_, index) => 'callup-allowed-' + suffix + '-' + (index + 1));
    const unassignedAthleteId = 'callup-denied-' + suffix;

    await prisma.team.createMany({
      data: [
        { id: assignedTeamId, name: 'Equipa atribuída ' + suffix, season: matchTeam!.season, clubId: matchTeam!.clubId },
        { id: unassignedTeamId, name: 'Equipa não atribuída ' + suffix, season: matchTeam!.season, clubId: matchTeam!.clubId },
      ],
    });
    await prisma.athlete.createMany({
      data: [
        ...assignedAthleteIds.map((id, index) => ({ id, name: 'Atleta escalão atribuído ' + (index + 1) + ' ' + suffix, clubId: matchTeam!.clubId })),
        { id: unassignedAthleteId, name: 'Atleta escalão não atribuído ' + suffix, clubId: matchTeam!.clubId },
      ],
    });
    const otherClub = await prisma.club.findFirst({ where: { id: { not: matchTeam!.clubId! } }, select: { id: true } });
    let otherClubAthleteId = '';
    let otherClubTeamId = '';
    if (otherClub) {
      otherClubAthleteId = 'callup-other-club-' + suffix;
      otherClubTeamId = 'callup-other-team-' + suffix;
      await prisma.team.create({ data: { id: otherClubTeamId, name: 'Equipa outro clube ' + suffix, season: matchTeam!.season, clubId: otherClub.id } });
      await prisma.athlete.create({ data: { id: otherClubAthleteId, name: 'Atleta outro clube ' + suffix, clubId: otherClub.id } });
      await prisma.teamMembership.create({ data: { teamId: otherClubTeamId, athleteId: otherClubAthleteId } });
    }
    await prisma.teamMembership.createMany({
      data: [
        ...assignedAthleteIds.map(athleteId => ({ teamId: assignedTeamId, athleteId })),
        { teamId: unassignedTeamId, athleteId: unassignedAthleteId },
      ],
    });
    await prisma.coachAssignment.create({ data: { userId: 'test-coach', teamId: assignedTeamId } });

    await page.goto('/__test__/session?role=COACH&club=A');
    const rosterResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10');
    expect(rosterResponse.status(), await rosterResponse.text()).toBe(200);
    const roster = await rosterResponse.json();
    const rosterIds = new Set((roster.athletes as { id: string }[]).map(athlete => athlete.id));
    for (const athleteId of assignedAthleteIds) expect(rosterIds.has(athleteId)).toBe(true);
    expect(rosterIds.has(unassignedAthleteId)).toBe(true);
    if (otherClubAthleteId) expect(rosterIds.has(otherClubAthleteId)).toBe(false);

    const created = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: 'Adversário estratégia ' + suffix,
        kickoff: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: 'SCHEDULED',
        isHome: true,
        durationMinutes: 90,
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    const matchId = (await created.json()).match.id as string;
    const principles = {
      offensiveOrganization: 'Criar largura.',
      defensiveTransition: 'Reagir à perda.',
      defensiveOrganization: 'Fechar o corredor central.',
      offensiveTransition: 'Progredir rapidamente.',
      offensiveSetPieces: 'Atacar primeiro poste.',
      defensiveSetPieces: 'Defender zona.',
    };
    const strategyFor = (athleteIds: string[]) => ({
      tacticalGameModelId: null,
      formation: '4-3-3',
      notes: '',
      principles,
      calledUpAthleteIds: athleteIds,
      startingAthleteIds: [athleteIds[0]],
      positions: [{ athleteId: athleteIds[0], x: 50, y: 50 }],
      drawings: [],
    });

    const allowed = await page.request.patch('/api/matches', {
      data: {
        id: matchId,
        action: 'strategy',
        strategy: strategyFor(assignedAthleteIds),
        sourceTeamIds: Object.fromEntries(assignedAthleteIds.map(athleteId => [athleteId, assignedTeamId])),
      },
    });
    expect(allowed.status(), await allowed.text()).toBe(200);

    const crossTeamStrategy = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'strategy', strategy: strategyFor([unassignedAthleteId]), sourceTeamIds: { [unassignedAthleteId]: unassignedTeamId } },
    });
    expect(crossTeamStrategy.status(), await crossTeamStrategy.text()).toBe(200);

    const playerData = (athleteId: string, sourceTeamId: string) => ({
      id: matchId,
      action: 'player',
      athleteId,
      sourceTeamId,
      calledUp: true,
      played: false,
      starter: false,
      minutes: 0,
      goals: 0,
      goalsConceded: 0,
      assists: 0,
      ownGoals: 0,
      rating: null,
    });
    const allowedPlayer = await page.request.patch('/api/matches', {
      data: playerData(assignedAthleteIds[0], assignedTeamId),
    });
    expect(allowedPlayer.status(), await allowedPlayer.text()).toBe(200);
    const deniedPlayer = await page.request.patch('/api/matches', {
      data: playerData(unassignedAthleteId, unassignedTeamId),
    });
    expect(deniedPlayer.status(), await deniedPlayer.text()).toBe(200);
    if (otherClubAthleteId) {
      const crossClubPlayer = await page.request.patch('/api/matches', { data: playerData(otherClubAthleteId, otherClubTeamId) });
      expect(crossClubPlayer.status(), await crossClubPlayer.text()).toBe(400);
    }

    const persistedResponse = await page.request.get('/api/matches?teamId=team-a&page=1&pageSize=10');
    expect(persistedResponse.status(), await persistedResponse.text()).toBe(200);
    const persisted = await persistedResponse.json();
    const savedMatch = persisted.matches.find((item: { id: string }) => item.id === matchId);
    expect(savedMatch.strategy.calledUpAthleteIds).toEqual([unassignedAthleteId]);
    const persistedPlayer = savedMatch.players.find((player: { athleteId: string }) => player.athleteId === unassignedAthleteId);
    expect(persistedPlayer).toMatchObject({ sourceTeamId: unassignedTeamId, calledUp: true });
  });


  test('treinador grava e consulta avaliação de atleta de outro escalão na equipa atribuída', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A fixture escreve na base sintética e corre uma vez.');
    const homeTeam = await prisma.team.findUnique({ where: { id: 'team-a' }, select: { id: true, clubId: true, season: true } });
    expect(homeTeam?.clubId).toBeTruthy();

    const suffix = randomUUID().slice(0, 8);
    const destinationTeamId = 'evaluation-destination-' + suffix;
    const sourceTeamId = 'evaluation-source-' + suffix;
    const athleteId = 'evaluation-cross-athlete-' + suffix;

    await prisma.team.createMany({ data: [
      { id: destinationTeamId, name: 'Infantis avaliação ' + suffix, season: homeTeam!.season, clubId: homeTeam!.clubId },
      { id: sourceTeamId, name: 'Iniciados avaliação ' + suffix, season: homeTeam!.season, clubId: homeTeam!.clubId },
    ] });
    await prisma.athlete.create({ data: { id: athleteId, name: 'Atleta avaliação cross-team ' + suffix, clubId: homeTeam!.clubId } });
    await prisma.teamMembership.create({ data: { teamId: sourceTeamId, athleteId } });
    await prisma.coachAssignment.create({ data: { userId: 'test-coach', teamId: destinationTeamId } });

    await page.goto('/__test__/session?role=COACH&club=A');
    const athleteResponse = await page.request.get('/api/evaluation-athletes');
    expect(athleteResponse.status(), await athleteResponse.text()).toBe(200);
    const athletePayload = await athleteResponse.json();
    const availableAthlete = athletePayload.athletes.find((item: { id: string }) => item.id === athleteId);
    expect(availableAthlete).toBeTruthy();
    expect(availableAthlete.teams).toContainEqual({ id: destinationTeamId, name: 'Infantis avaliação ' + suffix, season: homeTeam!.season });

    const created = await page.request.post('/api/evaluations', { data: {
      athleteId,
      teamId: destinationTeamId,
      periodYear: 2026,
      periodQuarter: 4,
      position: '',
      observation: 'Avaliação de atleta convocado de outro escalão.',
      strengths: 'Boa leitura de jogo.',
      improvements: 'Acelerar decisão.',
      technicalDirector: 'Treinador de Infantis',
      scores: [{ criterion: evaluationCriteria[0], score: 4 }],
    } });
    expect(created.status(), await created.text()).toBe(201);
    const createdBody = await created.json();
    expect(createdBody.evaluation).toMatchObject({ athleteId, teamId: destinationTeamId, status: 'DRAFT' });
    expect(createdBody.evaluation.scores).toContainEqual({ criterion: evaluationCriteria[0], score: 4, evaluationId: createdBody.evaluation.id, id: expect.any(String) });

    const historyResponse = await page.request.get('/api/evaluations?athleteId=' + athleteId);
    expect(historyResponse.status(), await historyResponse.text()).toBe(200);
    const history = await historyResponse.json();
    expect(history.evaluations).toHaveLength(1);
    expect(history.evaluations[0]).toMatchObject({ athleteId, team: { id: destinationTeamId, name: 'Infantis avaliação ' + suffix } });
  });

  test('o histórico do atleta inclui jogos fechados por outra equipa do mesmo clube', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'A fixture escreve na base sintética e corre uma vez.');
    const homeTeam = await prisma.team.findUnique({ where: { id: 'team-a' }, select: { id: true, clubId: true, season: true } });
    expect(homeTeam?.clubId).toBeTruthy();

    const suffix = randomUUID().slice(0, 8);
    const athleteId = 'history-callup-athlete-' + suffix;
    const awayTeamId = 'history-callup-team-' + suffix;
    const matchId = 'history-callup-match-' + suffix;

    await prisma.team.create({
      data: { id: awayTeamId, name: 'Infantis A ' + suffix, season: homeTeam!.season, clubId: homeTeam!.clubId },
    });
    await prisma.athlete.create({
      data: { id: athleteId, name: 'Atleta convocado ' + suffix, clubId: homeTeam!.clubId },
    });
    await prisma.teamMembership.create({ data: { teamId: homeTeam!.id, athleteId } });
    await prisma.match.create({
      data: {
        id: matchId, teamId: awayTeamId, clubId: homeTeam!.clubId,
        opponent: 'Adversário chamada ' + suffix, kickoff: new Date('2026-12-10T10:00:00.000Z'),
        isHome: true, status: 'COMPLETED', sheetStatus: 'OPEN',
        players: { create: { athleteId, sourceTeamId: homeTeam!.id, calledUp: true, played: true, minutes: 65, goals: 1, assists: 0 } },
      },
    });
    // Use the supported lifecycle API. A coordinator can close this
    // same-club fixture even though the coach is assigned to the athlete's
    // source team rather than the team that hosted the match.
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const closeResponse = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'closeSheet' },
    });
    expect(closeResponse.status(), await closeResponse.text()).toBe(200);

    await page.goto('/__test__/session?role=COACH&club=A');
    const response = await page.request.get('/api/athlete-history?athleteId=' + athleteId);
    expect(response.status(), await response.text()).toBe(200);
    const history = await response.json();
    expect(history.matchStats).toHaveLength(1);
    expect(history.matchStats[0]).toMatchObject({
      minutes: 65, goals: 1,
      match: { id: matchId, team: { name: 'Infantis A ' + suffix } },
    });
    // The synthetic database enforces append-only match lifecycle records;
    // these uniquely named fixtures live only for this CI database run.
  });

});
