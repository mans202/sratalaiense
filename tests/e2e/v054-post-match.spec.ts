import { test, expect } from '@playwright/test';

function matchFixture(canManageAnalysis: boolean) {
  return {
    matches: [{
      id: 'match-v054', teamId: 'team-v054', opponent: 'Adversário v0.54',
      kickoff: '2026-11-20T15:00:00.000Z', status: 'COMPLETED', goalsFor: 3, goalsAgainst: 1,
      strategy: null, materialChecklist: canManageAnalysis ? ['Coletes'] : null,
      collectiveReport: canManageAnalysis ? { offensiveOrganization: 'Criámos superioridade', defensiveTransition: '', defensiveOrganization: '', offensiveTransition: '', defensiveSetPieces: '', offensiveSetPieces: '', statistics: '8 remates' } : null,
      players: [{ athleteId: 'athlete-v054', calledUp: true, played: true, starter: true, minutes: 70, goals: 1, assists: 1, rating: 8, notes: null }],
      team: { id: 'team-v054', name: 'Sub-15', season: '2026/2027' },
    }],
    teams: [{ id: 'team-v054', clubId: 'club-v054', name: 'Sub-15', season: '2026/2027', clubName: 'Clube E2E', clubLogoUrl: null }],
    athletes: [{ id: 'athlete-v054', name: 'Atleta Teste', jerseyNumber: 7, memberships: [{ teamId: 'team-v054' }] }],
    canManageAnalysis,
  };
}

test.describe('v0.54 — pós-jogo e estatísticas', () => {
  test('apresenta resultados coletivos, convocatórias e participação individual', async ({ page }) => {
    test.setTimeout(90000);
    let savedReport: any = null;
    const payload = matchFixture(true);
    await page.goto('/__test__/session?role=COORDINATOR');
    await page.route('**/api/matches', async route => {
      if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      const body = route.request().postDataJSON();
      if (body.action === 'report') savedReport = body;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ match: payload.matches[0] }) });
    });
    await page.route('**/api/match-stats**', route => route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        summary: { games: 1, wins: 1, draws: 0, losses: 0, goalsFor: 3, goalsAgainst: 1, goalDifference: 2 },
        stats: [{ id: 'athlete-v054', name: 'Atleta Teste', jerseyNumber: 7, callups: 1, games: 1, starts: 1, minutes: 70, goals: 1, assists: 1, averageRating: 8 }],
      }),
    }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [], canManage: false }) }));
    await page.goto('/jogos');
    await expect(page.getByText('Vitórias')).toBeVisible();
    await expect(page.getByText('Golos marcados')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Convocatórias' })).toBeVisible();
    await expect(page.getByText('Atleta Teste')).toBeVisible();
    await page.getByRole('button', { name: /Adversário v0\.54/ }).click();
    await expect(page.getByRole('heading', { name: /Ficha e relatório coletivo/ })).toBeVisible();
    await page.getByLabel('Organização ofensiva').fill('Pressão e largura após recuperação');
    await page.getByRole('button', { name: 'Guardar ficha e relatório' }).click();
    await expect.poll(() => savedReport?.collectiveReport?.offensiveOrganization).toBe('Pressão e largura após recuperação');
  });

  test('não apresenta análise coletiva a utilizadores administrativos não técnicos', async ({ page }) => {
    const payload = matchFixture(false);
    await page.goto('/__test__/session?role=ADMINISTRATIVE');
    await page.route('**/api/matches', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) }));
    await page.route('**/api/match-stats**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ summary: { games: 1, wins: 1, draws: 0, losses: 0, goalsFor: 3, goalsAgainst: 1 }, stats: [] }) }));
    await page.route('**/api/opponent-clubs', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ clubs: [], canManage: false }) }));
    await page.goto('/jogos');
    await page.getByRole('button', { name: /Adversário v0\.54/ }).click();
    await expect(page.getByRole('heading', { name: /Ficha e relatório coletivo/ })).toHaveCount(0);
  });
});

test.describe('v0.54 — autorização HTTP real e isolamento multi-clube', () => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires isolated opt-in multi-club PostgreSQL fixture');

  test('persiste estatísticas reais, protege relatório por role e bloqueia dados de outro clube', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/__test__/session?role=COORDINATOR&club=A');

    // Exercise the actual Next.js API routes against the disposable PostgreSQL fixture.
    const scheduled = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: 'Jogo ainda não terminado',
        kickoff: new Date().toISOString(),
        status: 'SCHEDULED',
        isHome: true,
      },
    });
    expect(scheduled.status()).toBe(201);
    const scheduledId = (await scheduled.json()).match.id as string;
    const prematureReport = await page.request.patch('/api/matches', {
      data: {
        id: scheduledId,
        action: 'report',
        materialChecklist: [],
        collectiveReport: {
          offensiveOrganization: '', defensiveTransition: '', defensiveOrganization: '',
          offensiveTransition: '', defensiveSetPieces: '', offensiveSetPieces: '', statistics: '',
        },
      },
    });
    expect(prematureReport.status()).toBe(409);

    const created = await page.request.post('/api/matches', {
      data: {
        teamId: 'team-a',
        opponent: 'Adversário HTTP v0.54',
        kickoff: new Date().toISOString(),
        status: 'COMPLETED',
        goalsFor: 3,
        goalsAgainst: 1,
        isHome: true,
      },
    });
    expect(created.status()).toBe(201);
    const matchId = (await created.json()).match.id as string;

    const playerUpdate = await page.request.patch('/api/matches', {
      data: {
        id: matchId,
        action: 'player',
        athleteId: 'athlete-a',
        calledUp: true,
        played: true,
        starter: true,
        minutes: 65,
        goals: 2,
        assists: 1,
        rating: 8.5,
        notes: 'Registo sintético de validação',
      },
    });
    expect(playerUpdate.status()).toBe(200);

    const statsResponse = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsResponse.status()).toBe(200);
    const stats = await statsResponse.json();
    expect(stats.summary).toMatchObject({
      games: 1, wins: 1, draws: 0, losses: 0,
      goalsFor: 3, goalsAgainst: 1, goalDifference: 2,
    });
    expect(stats.stats.find((row: { id: string }) => row.id === 'athlete-a')).toMatchObject({
      callups: 1, games: 1, starts: 1, minutes: 65, goals: 2, assists: 1, averageRating: 8.5,
    });

    const report = {
      offensiveOrganization: 'Organização ofensiva sintética',
      defensiveTransition: 'Transição defensiva sintética',
      defensiveOrganization: 'Organização defensiva sintética',
      offensiveTransition: 'Transição ofensiva sintética',
      defensiveSetPieces: 'Bolas paradas defensivas sintéticas',
      offensiveSetPieces: 'Bolas paradas ofensivas sintéticas',
      statistics: 'Relatório HTTP privado do clube A',
    };
    const reportBody = {
      id: matchId,
      action: 'report',
      materialChecklist: ['Coletes'],
      collectiveReport: report,
    };

    const initialSave = await page.request.patch('/api/matches', { data: reportBody });
    expect(initialSave.status()).toBe(200);

    // The report is visible and writable only to the technical roles.
    const roleExpectations: Array<[string, boolean]> = [
      ['SUPER_ADMIN', true],
      ['COORDINATOR', true],
      ['COACH', true],
      ['CLUB_MANAGER', false],
      ['ADMIN', false],
      ['ADMINISTRATIVE', false],
      ['GUARDIAN', false],
    ];
    for (const [role, allowed] of roleExpectations) {
      await page.goto('/__test__/session?role=' + role + '&club=A');
      if (role !== 'GUARDIAN') {
        const listResponse = await page.request.get('/api/matches');
        expect(listResponse.status(), role + ' GET /api/matches').toBe(200);
        const payload = await listResponse.json();
        const match = payload.matches.find((item: { id: string }) => item.id === matchId);
        expect(match, role + ' match visibility').toBeTruthy();
        expect(payload.canManageAnalysis, role + ' analysis capability').toBe(allowed);
        if (!allowed) {
          expect(match.collectiveReport, role + ' report redaction').toBeNull();
          expect(match.materialChecklist, role + ' checklist redaction').toBeNull();
        } else {
          expect(match.collectiveReport?.statistics).toBe(report.statistics);
        }
      } else {
        expect((await page.request.get('/api/matches')).status()).toBe(403);
      }
      const write = await page.request.patch('/api/matches', { data: reportBody });
      expect(write.status(), role + ' report write').toBe(allowed ? 200 : 403);
    }

    // Club A cannot enumerate, calculate statistics for, or write reports to club B.
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    expect((await page.request.get('/api/matches?teamId=team-b')).status()).toBe(403);
    expect((await page.request.get('/api/match-stats?teamId=team-b')).status()).toBe(404);
    const foreignReport = await page.request.patch('/api/matches', {
      data: { ...reportBody, id: 'match-b' },
    });
    expect(foreignReport.status()).toBe(404);
    const localMatches = await page.request.get('/api/matches');
    expect((await localMatches.json()).matches.some((item: { id: string }) => item.id === 'match-b')).toBe(false);
  });
});
