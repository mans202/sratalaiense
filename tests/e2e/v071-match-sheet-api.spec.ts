import { expect, test } from '@playwright/test';

test.describe('v0.71 — autorização e bloqueio real das APIs de jogos', () => {
  test('bloqueia todas as escritas após fecho e limita reabertura/arquivo', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/__test__/session?role=COACH&club=A');
    const created = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: 'Adversário API v0.71',
        kickoff: '2026-12-15T15:00:00.000Z',
        status: 'SCHEDULED',
        isHome: true,
      },
    });
    expect(created.status()).toBe(201);
    const matchId = (await created.json()).match.id as string;

    const completed = await page.request.patch('/api/matches', {
      data: {
        id: matchId, teamId: 'team-a', opponent: 'Adversário API v0.71',
        kickoff: '2026-12-15T15:00:00.000Z', status: 'COMPLETED',
        goalsFor: 2, goalsAgainst: 1, isHome: true,
      },
    });
    expect(completed.status(), await completed.text()).toBe(200);

    const playerStat = await page.request.patch('/api/matches', {
      data: {
        id: matchId, action: 'player', athleteId: 'athlete-a',
        calledUp: true, played: true, starter: true, minutes: 45,
        goals: 1, ownGoals: 0, assists: 0, rating: 7.5, notes: 'QA',
        sourceTeamId: 'team-a',
      },
    });
    expect(playerStat.status(), await playerStat.text()).toBe(200);

    const openStats = await page.request.get('/api/match-stats?teamId=team-a');
    expect(openStats.status(), await openStats.text()).toBe(200);
    const openStatsPayload = await openStats.json();
    expect(openStatsPayload.results.some((match: { id: string }) => match.id === matchId)).toBe(false);
    expect(openStatsPayload.stats.find((athlete: { id: string }) => athlete.id === 'athlete-a')?.games ?? 0).toBe(0);
    const openAthleteHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(openAthleteHistory.status(), await openAthleteHistory.text()).toBe(200);
    expect((await openAthleteHistory.json()).matchStats.some((row: { match: { id: string } }) => row.match.id === matchId)).toBe(false);

    const closed = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'closeSheet' },
    });
    expect(closed.status(), await closed.text()).toBe(200);

    const closedStats = await page.request.get('/api/match-stats?teamId=team-a');
    expect(closedStats.status(), await closedStats.text()).toBe(200);
    const closedStatsPayload = await closedStats.json();
    expect(closedStatsPayload.results.some((match: { id: string }) => match.id === matchId)).toBe(true);
    expect(closedStatsPayload.stats.find((athlete: { id: string }) => athlete.id === 'athlete-a')?.games).toBe(1);
    const closedAthleteHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(closedAthleteHistory.status(), await closedAthleteHistory.text()).toBe(200);
    expect((await closedAthleteHistory.json()).matchStats.some((row: { match: { id: string } }) => row.match.id === matchId)).toBe(true);

    const blockedWrites = [
      { id: matchId, opponent: 'Alteração ao adversário', teamId: 'team-a', kickoff: '2026-12-15T15:00:00.000Z', status: 'SCHEDULED', isHome: true },
      { id: matchId, action: 'player', athleteId: 'athlete-a', minutes: 45 },
      { id: matchId, action: 'report', collectiveReport: { statistics: 'Tentativa de alteração' } },
      { id: matchId, action: 'strategy', strategy: { formation: '4-3-3' } },
    ];
    for (const body of blockedWrites) {
      const response = await page.request.patch('/api/matches', { data: body });
      expect(response.status(), JSON.stringify(body)).toBe(409);
    }

    const coachReopen = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'reopenSheet' },
    });
    expect(coachReopen.status(), await coachReopen.text()).toBe(200);

    const reopenedStats = await page.request.get('/api/match-stats?teamId=team-a');
    expect(reopenedStats.status(), await reopenedStats.text()).toBe(200);
    expect((await reopenedStats.json()).results.some((match: { id: string }) => match.id === matchId)).toBe(false);
    const reopenedAthleteHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(reopenedAthleteHistory.status(), await reopenedAthleteHistory.text()).toBe(200);
    expect((await reopenedAthleteHistory.json()).matchStats.some((row: { match: { id: string } }) => row.match.id === matchId)).toBe(false);

    const coachArchive = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'archive' },
    });
    expect(coachArchive.status(), await coachArchive.text()).toBe(200);
    const archivedList = await page.request.get('/api/matches');
    expect(archivedList.status()).toBe(200);
    const archivedPayload = await archivedList.json();
    expect(archivedPayload.matches.some((match: { id: string }) => match.id === matchId)).toBe(false);
    expect(archivedPayload.archivedMatches.some((match: { id: string }) => match.id === matchId)).toBe(true);
    const archivedStats = await page.request.get('/api/match-stats?teamId=team-a');
    expect(archivedStats.status(), await archivedStats.text()).toBe(200);
    expect((await archivedStats.json()).results.some((match: { id: string }) => match.id === matchId)).toBe(false);
    const archivedAthleteHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(archivedAthleteHistory.status(), await archivedAthleteHistory.text()).toBe(200);
    expect((await archivedAthleteHistory.json()).matchStats.some((row: { match: { id: string } }) => row.match.id === matchId)).toBe(false);

    const restored = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'restore' },
    });
    expect(restored.status(), await restored.text()).toBe(200);
    const restoredList = await page.request.get('/api/matches');
    const restoredPayload = await restoredList.json();
    const restoredMatch = restoredPayload.matches.find((match: { id: string }) => match.id === matchId);
    expect(restoredMatch).toMatchObject({ sheetStatus: 'CLOSED', archivedAt: null });
    const restoredStats = await page.request.get('/api/match-stats?teamId=team-a');
    expect(restoredStats.status(), await restoredStats.text()).toBe(200);
    expect((await restoredStats.json()).results.some((match: { id: string }) => match.id === matchId)).toBe(true);
    const restoredAthleteHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(restoredAthleteHistory.status(), await restoredAthleteHistory.text()).toBe(200);
    expect((await restoredAthleteHistory.json()).matchStats.some((row: { match: { id: string } }) => row.match.id === matchId)).toBe(true);

    const reopenedAgain = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'reopenSheet' },
    });
    expect(reopenedAgain.status(), await reopenedAgain.text()).toBe(200);

    for (const status of ['POSTPONED', 'CANCELLED']) {
      const legacyCreate = await page.request.post('/api/matches', {
        data: { teamId: 'team-a', opponent: 'Estado legado', kickoff: '2026-12-16T15:00:00.000Z', status, isHome: true },
      });
      expect(legacyCreate.status(), status).toBe(400);
    }
  });
});
