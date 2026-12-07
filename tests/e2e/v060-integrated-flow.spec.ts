import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { evaluationCriteria } from '../../lib/evaluation-criteria';

const principleKeys = [
  'offensiveOrganization',
  'defensiveTransition',
  'defensiveOrganization',
  'offensiveTransition',
  'offensiveSetPieces',
  'defensiveSetPieces',
] as const;

test.describe('v0.60 — fluxo integrado real de jogo, família e evolução', () => {
  test('persiste estratégia, convocatória, notificação, resultado, relatório e estatísticas via HTTP real', async ({ page }) => {
    test.setTimeout(120000);
    const suffix = randomUUID().slice(0, 8);
    const opponent = 'Adversário v060 ' + suffix;
    const principles = Object.fromEntries(principleKeys.map(key => [key, {
      description: 'Princípio ' + key + ' — ' + suffix,
      coachingPoints: 'Ponto de treino ' + key,
      drawing: {},
    }]));

    await page.goto('/__test__/session?role=COORDINATOR');
    const modelResponse = await page.request.post('/api/admin/game-models', {
      data: { name: 'Modelo v060 ' + suffix, season: '2026/2027', description: 'Modelo sintético E2E', principles },
    });
    expect(modelResponse.status(), await modelResponse.text()).toBe(201);
    const model = (await modelResponse.json()).model;

    const baselineStatsResponse = await page.request.get('/api/match-stats?teamId=team-a');
    expect(baselineStatsResponse.status(), await baselineStatsResponse.text()).toBe(200);
    const baselineStats = await baselineStatsResponse.json();
    const baselineAthlete = baselineStats.stats.find((item: { id: string }) => item.id === 'athlete-a');
    const baselineGames = baselineStats.summary.games;
    const baselineWins = baselineStats.summary.wins;
    const baselineGoalsFor = baselineStats.summary.goalsFor;
    const baselineGoalsAgainst = baselineStats.summary.goalsAgainst;
    const baselinePlayerGames = baselineAthlete?.games ?? 0;
    const baselinePlayerStarts = baselineAthlete?.starts ?? 0;
    const baselinePlayerMinutes = baselineAthlete?.minutes ?? 0;
    const baselinePlayerGoals = baselineAthlete?.goals ?? 0;
    const baselinePlayerAssists = baselineAthlete?.assists ?? 0;

    const kickoff = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const createMatch = await page.request.post('/api/matches', {
      data: { teamId: 'team-a', opponent, kickoff, status: 'SCHEDULED', isHome: true, durationMinutes: 90 },
    });
    expect(createMatch.status(), await createMatch.text()).toBe(201);
    const match = (await createMatch.json()).match;

    const strategy = {
      tacticalGameModelId: model.id,
      formation: '4-3-3',
      notes: 'Estratégia integrada ' + suffix,
      principles: Object.fromEntries(principleKeys.map(key => [key, principles[key].description + '\n' + principles[key].coachingPoints])),
      calledUpAthleteIds: ['athlete-a'],
      startingAthleteIds: ['athlete-a'],
      positions: [{ athleteId: 'athlete-a', x: 50, y: 50 }],
      opponentPositions: [{ id: 'opponent-v060-' + suffix, x: 24, y: 36 }],
      drawings: [{ kind: 'arrow', x1: 20, y1: 40, x2: 80, y2: 40, label: 'Progressão' }],
    };
    const strategyResponse = await page.request.patch('/api/matches', {
      data: { id: match.id, action: 'strategy', strategy, sourceTeamIds: { 'athlete-a': 'team-a' } },
    });
    expect(strategyResponse.status(), await strategyResponse.text()).toBe(200);
    expect((await strategyResponse.json()).match.strategy).toMatchObject({ tacticalGameModelId: model.id, calledUpAthleteIds: ['athlete-a'] });
    const persistedStrategyResponse = await page.request.get('/api/matches?teamId=team-a');
    expect(persistedStrategyResponse.status(), await persistedStrategyResponse.text()).toBe(200);
    const persistedMatches = await persistedStrategyResponse.json();
    expect(persistedMatches.matches.find((item: { id: string }) => item.id === match.id)?.strategy.opponentPositions).toEqual([
      { id: 'opponent-v060-' + suffix, x: 24, y: 36 },
    ]);

    await page.goto('/__test__/session?role=GUARDIAN');
    const notificationsResponse = await page.request.get('/api/notifications');
    expect(notificationsResponse.status(), await notificationsResponse.text()).toBe(200);
    const notificationPayload = await notificationsResponse.json();
    const callupNotification = notificationPayload.notifications.find((item: {
      kind: string; type: string; announcement: { title: string; body: string }; href: string | null;
    }) => item.kind === 'activity' && item.type === 'CALLUP_PUBLISHED');
    expect(callupNotification).toBeTruthy();
    expect(callupNotification.announcement.title).toBe('Nova convocatória');
    expect(callupNotification.announcement.body).not.toContain(opponent);
    expect(callupNotification.href).toBe('/jogos');

    const markCallupRead = await page.request.patch('/api/notifications', {
      data: { id: callupNotification.id, kind: 'activity' },
    });
    expect(markCallupRead.status(), await markCallupRead.text()).toBe(200);
    const unreadNotifications = await page.request.get('/api/notifications?filter=UNREAD');
    expect(unreadNotifications.status(), await unreadNotifications.text()).toBe(200);
    expect((await unreadNotifications.json()).notifications.some((item: { id: string }) =>
      item.id === callupNotification.id,
    )).toBe(false);

    await page.goto('/__test__/session?role=COORDINATOR');
    const completeResponse = await page.request.patch('/api/matches', {
      data: { id: match.id, opponent, kickoff, status: 'COMPLETED', goalsFor: 2, goalsAgainst: 1, isHome: true, durationMinutes: 90 },
    });
    expect(completeResponse.status(), await completeResponse.text()).toBe(200);
    expect((await completeResponse.json()).match.status).toBe('COMPLETED');

    const playerResponse = await page.request.patch('/api/matches', {
      data: { id: match.id, action: 'player', athleteId: 'athlete-a', sourceTeamId: 'team-a', calledUp: true, played: true, starter: true, minutes: 70, goals: 1, assists: 1, rating: 8.5 },
    });
    expect(playerResponse.status(), await playerResponse.text()).toBe(200);
    expect((await playerResponse.json()).player).toMatchObject({ athleteId: 'athlete-a', played: true, minutes: 70, goals: 1, assists: 1 });

    const reportResponse = await page.request.patch('/api/matches', {
      data: {
        id: match.id,
        action: 'report',
        materialChecklist: ['Bolas', 'Coletes'],
        collectiveReport: {
          offensiveOrganization: 'Boa largura.',
          defensiveTransition: 'Reação rápida.',
          defensiveOrganization: 'Equipa compacta.',
          offensiveTransition: 'Progressão vertical.',
          defensiveSetPieces: 'Marcação zonal.',
          offensiveSetPieces: 'Ataque ao primeiro poste.',
          statistics: 'Resultado 2-1; atleta com 1 golo e 1 assistência.',
        },
      },
    });
    expect(reportResponse.status(), await reportResponse.text()).toBe(200);
    expect((await reportResponse.json()).match.collectiveReport.statistics).toContain('2-1');

    const openSheetStatsResponse = await page.request.get('/api/match-stats?teamId=team-a');
    expect(openSheetStatsResponse.status(), await openSheetStatsResponse.text()).toBe(200);
    const openSheetStats = await openSheetStatsResponse.json();
    expect(openSheetStats.summary).toMatchObject({
      games: baselineGames,
      wins: baselineWins,
      goalsFor: baselineGoalsFor,
      goalsAgainst: baselineGoalsAgainst,
    });
    expect(openSheetStats.stats.find((item: { id: string }) => item.id === 'athlete-a')?.games ?? 0).toBe(baselinePlayerGames);

    const closeSheetResponse = await page.request.patch('/api/matches', {
      data: { id: match.id, action: 'closeSheet' },
    });
    expect(closeSheetResponse.status(), await closeSheetResponse.text()).toBe(200);
    expect((await closeSheetResponse.json()).match.sheetStatus).toBe('CLOSED');

    const statsResponse = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsResponse.status(), await statsResponse.text()).toBe(200);
    const statsPayload = await statsResponse.json();
    expect(statsPayload.summary).toMatchObject({
      games: baselineGames + 1,
      wins: baselineWins + 1,
      goalsFor: baselineGoalsFor + 2,
      goalsAgainst: baselineGoalsAgainst + 1,
    });
    expect(statsPayload.stats.find((item: { id: string }) => item.id === 'athlete-a')).toMatchObject({
      games: baselinePlayerGames + 1,
      starts: baselinePlayerStarts + 1,
      minutes: baselinePlayerMinutes + 70,
      goals: baselinePlayerGoals + 1,
      assists: baselinePlayerAssists + 1,
    });

    const dashboardBeforeEvaluation = await page.request.get('/api/dashboard');
    expect(dashboardBeforeEvaluation.status()).toBe(200);
    const dashboardBaseline = await dashboardBeforeEvaluation.json();
    const baselineCriterion = dashboardBaseline.criterionEvolution.find((item: { teamId: string; criterion: string }) => item.teamId === 'team-a' && item.criterion === 'Velocidade');

    const createEvaluation = async (quarter: number, observation: string) => {
      const response = await page.request.post('/api/evaluations', {
        data: {
          athleteId: 'athlete-a',
          teamId: 'team-a',
          periodYear: 2026,
          periodQuarter: quarter,
          birthDate: '',
          observation,
          strengths: 'Passe e comunicação.',
          improvements: 'Velocidade de decisão.',
          technicalDirector: 'NOTA_INTERNA_V060_' + suffix,
          position: '',
          scores: evaluationCriteria.map(criterion => ({ criterion, score: quarter + 1 })),
        },
      });
      expect(response.status(), await response.text()).toBe(201);
      return (await response.json()).evaluation.id as string;
    };
    const publishedId = await createEvaluation(1, 'PUBLICADA_V060_' + suffix);
    const publishResponse = await page.request.patch('/api/evaluations', { data: { id: publishedId, status: 'PUBLISHED' } });
    expect(publishResponse.status(), await publishResponse.text()).toBe(200);
    const draftId = await createEvaluation(2, 'DRAFT_V060_' + suffix);
    const deletedId = await createEvaluation(3, 'DELETED_V060_' + suffix);
    const deletePublish = await page.request.patch('/api/evaluations', { data: { id: deletedId, status: 'PUBLISHED' } });
    expect(deletePublish.status(), await deletePublish.text()).toBe(200);
    const deleteResponse = await page.request.delete('/api/evaluations', { data: { id: deletedId } });
    expect(deleteResponse.status(), await deleteResponse.text()).toBe(200);
    expect(draftId).toBeTruthy();

    await page.goto('/__test__/session?role=GUARDIAN');
    const historyResponse = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(historyResponse.status(), await historyResponse.text()).toBe(200);
    const history = await historyResponse.json();
    expect(history.evaluations.some((item: { id: string }) => item.id === publishedId)).toBe(true);
    expect(history.evaluations.some((item: { id: string }) => item.id === draftId)).toBe(false);
    expect(history.evaluations.some((item: { id: string }) => item.id === deletedId)).toBe(false);
    expect(history.evaluations.every((item: { status: string }) => item.status === 'PUBLISHED')).toBe(true);
    expect(history.evaluations.every((item: Record<string, unknown>) => !('observation' in item))).toBe(true);
    expect(history.evolution.some((item: { criterion: string }) => item.criterion === 'Velocidade')).toBe(true);
    const currentMatchStats = history.matchStats.find((item: { match: { id: string } }) => item.match.id === match.id);
    expect(currentMatchStats).toMatchObject({ minutes: 70, goals: 1, assists: 1 });
    expect([403, 404]).toContain((await page.request.get('/api/athlete-history?athleteId=athlete-b')).status());

    const guardianProfileResponse = await page.request.get('/api/athletes/athlete-a/training-summary');
    expect(guardianProfileResponse.status(), await guardianProfileResponse.text()).toBe(200);
    const guardianProfile = await guardianProfileResponse.json();
    expect(guardianProfile.evaluations.some((item: { id: string }) => item.id === publishedId)).toBe(true);
    expect(guardianProfile.evaluations.some((item: { id: string }) => item.id === draftId || item.id === deletedId)).toBe(false);
    expect(guardianProfile.evaluations.every((item: Record<string, unknown>) => !('technicalDirector' in item))).toBe(true);
    expect(guardianProfile.history.every((item: { notes: string }) => item.notes === '')).toBe(true);
    expect([403, 404]).toContain((await page.request.get('/api/athletes/athlete-b/training-summary')).status());

    await page.goto('/atleta/athlete-a/treinos');
    await expect(page.getByRole('heading', { name: 'Evolução individual por critério e época' })).toBeVisible();
    await expect(page.getByText('PUBLICADA_V060_' + suffix)).toHaveCount(0);
    const profileA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(profileA11y.violations, JSON.stringify(profileA11y.violations)).toEqual([]);
    const profileDimensions = await page.evaluate(() => ({ width: window.innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(profileDimensions.scroll).toBeLessThanOrEqual(profileDimensions.width + 1);

    await page.goto('/__test__/session?role=COORDINATOR');
    const dashboardResponse = await page.request.get('/api/dashboard');
    expect(dashboardResponse.status(), await dashboardResponse.text()).toBe(200);
    const dashboard = await dashboardResponse.json();
    const currentCriterion = dashboard.criterionEvolution.find((item: { teamId: string; criterion: string }) => item.teamId === 'team-a' && item.criterion === 'Velocidade');
    expect(currentCriterion).toBeTruthy();
    const baselineCount = baselineCriterion?.evaluations ?? 0;
    const baselineAverage = baselineCriterion?.average ?? 0;
    expect(currentCriterion.evaluations).toBe(baselineCount + 1);
    expect(currentCriterion.average).toBe(Math.round(((baselineAverage * baselineCount + 2) / (baselineCount + 1)) * 100) / 100);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Evolução por critério e época' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Velocidade' })).toBeVisible();
    const dashboardA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(dashboardA11y.violations, JSON.stringify(dashboardA11y.violations)).toEqual([]);
  });
});

test('v0.62 — inbox is accessible to ADMIN, COACH and GUARDIAN sessions', async ({ page }) => {
  for (const role of ['ADMIN', 'COACH', 'GUARDIAN'] as const) {
    await page.goto('/__test__/session?role=' + role);
    const response = await page.request.get('/api/notifications');
    expect(response.status(), role + ': ' + await response.text()).toBe(200);
    const payload = await response.json();
    expect(Array.isArray(payload.notifications)).toBe(true);
    expect(typeof payload.total).toBe('number');
    expect(payload.pageSize).toBe(20);

    for (const filter of ['ALL', 'UNREAD', 'READ']) {
      const filtered = await page.request.get('/api/notifications?filter=' + filter + '&page=1');
      expect(filtered.status(), role + ' / ' + filter + ': ' + await filtered.text()).toBe(200);
    }

    await page.goto('/notificacoes');
    await expect(page.getByRole('heading', { name: 'Notificações' })).toBeVisible();
  }
});
