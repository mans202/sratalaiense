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
      drawings: [{ kind: 'arrow', x1: 20, y1: 40, x2: 80, y2: 40, label: 'Progressão' }],
    };
    const strategyResponse = await page.request.patch('/api/matches', {
      data: { id: match.id, action: 'strategy', strategy, sourceTeamIds: { 'athlete-a': 'team-a' } },
    });
    expect(strategyResponse.status(), await strategyResponse.text()).toBe(200);
    expect((await strategyResponse.json()).match.strategy).toMatchObject({ tacticalGameModelId: model.id, calledUpAthleteIds: ['athlete-a'] });

    await page.goto('/__test__/session?role=GUARDIAN');
    const notificationsResponse = await page.request.get('/api/notifications');
    expect(notificationsResponse.status(), await notificationsResponse.text()).toBe(200);
    const notificationPayload = await notificationsResponse.json();
    expect(notificationPayload.notifications.some((item: { announcement: { title: string; body: string } }) =>
      item.announcement.title.includes('Convocatória') && item.announcement.body.includes(opponent),
    )).toBe(true);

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

    const statsResponse = await page.request.get('/api/match-stats?teamId=team-a');
    expect(statsResponse.status(), await statsResponse.text()).toBe(200);
    const statsPayload = await statsResponse.json();
    expect(statsPayload.summary).toMatchObject({ games: 1, wins: 1, goalsFor: 2, goalsAgainst: 1 });
    expect(statsPayload.stats.find((item: { id: string }) => item.id === 'athlete-a')).toMatchObject({ games: 1, starts: 1, minutes: 70, goals: 1, assists: 1 });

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
    expect(history.evaluations).toHaveLength(1);
    expect(history.evaluations[0].status).toBe('PUBLISHED');
    expect(history.evaluations[0].observation).toBeUndefined();
    expect(history.evolution.some((item: { criterion: string }) => item.criterion === 'Velocidade')).toBe(true);
    expect(history.matchStats).toHaveLength(1);
    expect(history.matchStats[0]).toMatchObject({ minutes: 70, goals: 1, assists: 1 });
    expect((await page.request.get('/api/athlete-history?athleteId=athlete-b')).status()).toBe(403);

    const guardianProfileResponse = await page.request.get('/api/athletes/athlete-a/training-summary');
    expect(guardianProfileResponse.status(), await guardianProfileResponse.text()).toBe(200);
    const guardianProfile = await guardianProfileResponse.json();
    expect(guardianProfile.evaluations).toHaveLength(1);
    expect(guardianProfile.evaluations[0].technicalDirector).toBeUndefined();
    expect(guardianProfile.history.every((item: { notes: string }) => item.notes === '')).toBe(true);
    expect((await page.request.get('/api/athletes/athlete-b/training-summary')).status()).toBe(403);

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
    expect(dashboard.criterionEvolution.some((item: { criterion: string; season: string; average: number }) =>
      item.criterion === 'Velocidade' && item.season === '2026/2027' && item.average === 2,
    )).toBe(true);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Evolução por critério e época' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Velocidade' })).toBeVisible();
    const dashboardA11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(dashboardA11y.violations, JSON.stringify(dashboardA11y.violations)).toEqual([]);
  });
});
