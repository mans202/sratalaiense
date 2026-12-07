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
        status: 'COMPLETED',
        goalsFor: 1,
        goalsAgainst: 0,
        isHome: true,
      },
    });
    expect(created.status()).toBe(201);
    const matchId = (await created.json()).match.id as string;

    const statsWhileOpen = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsWhileOpen.status(), await statsWhileOpen.text()).toBe(200);
    expect((await statsWhileOpen.json()).summary.games).toBe(0);

    const closed = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'closeSheet' },
    });
    expect(closed.status(), await closed.text()).toBe(200);

    const statsAfterClose = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsAfterClose.status(), await statsAfterClose.text()).toBe(200);
    expect((await statsAfterClose.json()).summary.games).toBe(1);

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

    const reopened = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'reopenSheet' },
    });
    expect(reopened.status(), await reopened.text()).toBe(200);

    const statsAfterReopen = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsAfterReopen.status(), await statsAfterReopen.text()).toBe(200);
    expect((await statsAfterReopen.json()).summary.games).toBe(0);

    const archived = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'archive' },
    });
    expect(archived.status(), await archived.text()).toBe(200);
    const archivedList = await page.request.get('/api/matches');
    expect(archivedList.status()).toBe(200);
    const archivedPayload = await archivedList.json();
    expect(archivedPayload.matches.some((match: { id: string }) => match.id === matchId)).toBe(false);
    expect(archivedPayload.archivedMatches.some((match: { id: string }) => match.id === matchId)).toBe(true);

    const restored = await page.request.patch('/api/matches', {
      data: { id: matchId, action: 'restore' },
    });
    expect(restored.status(), await restored.text()).toBe(200);
    const restoredList = await page.request.get('/api/matches');
    const restoredPayload = await restoredList.json();
    const restoredMatch = restoredPayload.matches.find((match: { id: string }) => match.id === matchId);
    expect(restoredMatch).toMatchObject({ sheetStatus: 'CLOSED', archivedAt: null });

    const statsAfterRestore = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsAfterRestore.status(), await statsAfterRestore.text()).toBe(200);
    expect((await statsAfterRestore.json()).summary.games).toBe(1);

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
