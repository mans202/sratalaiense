import { expect, test } from '@playwright/test';

test.describe('v0.65 — limites de acesso por perfil', () => {
  test('Guardian não acede a APIs administrativas ou de equipa técnica por URL direta', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN');

    const deniedGetEndpoints = [
      '/api/admin/access',
      '/api/admin/athletes',
      '/api/admin/assignments',
      '/api/admin/club-permissions',
      '/api/admin/coach-monthly-plans?teamId=team-a&month=2026-11',
      '/api/admin/exercises',
      '/api/admin/game-models',
      '/api/admin/planning?teamId=team-a',
      '/api/admin/seasons',
      '/api/admin/teams',
      '/api/admin/technical-calendar',
      '/api/admin/training-methodology',
      '/api/admin/users',
      '/api/dashboard',
      '/api/evaluation-athletes',
      '/api/match-stats?teamId=team-a',
      '/api/matches',
      '/api/training-performance',
    ];

    for (const endpoint of deniedGetEndpoints) {
      const response = await page.request.get(endpoint);
      expect(response.status(), endpoint).toBe(403);
    }
  });

  test('Guardian não consegue escrever no planeamento nem publicar imagens institucionais', async ({ page }) => {
    await page.goto('/__test__/session?role=GUARDIAN');

    const planningWrite = await page.request.post('/api/admin/planning', {
      data: {
        teamId: 'team-a',
        kind: 'MICRO',
        name: 'Tentativa Guardian',
        startsAt: '2026-11-02',
        endsAt: '2026-11-08',
      },
    });
    expect(planningWrite.status()).toBe(403);

    const imageUpload = await page.request.post('/api/admin/public-images', {
      headers: { 'x-sra-public-upload': '1' },
    });
    expect(imageUpload.status()).toBe(403);
  });

  test('Coach não consulta planeamento, plano mensal ou estatísticas de equipa não atribuída', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');

    const endpoints = [
      '/api/admin/planning?teamId=team-coach-unassigned',
      '/api/admin/coach-monthly-plans?teamId=team-coach-unassigned&month=2026-11',
      '/api/match-stats?teamId=team-coach-unassigned',
      '/api/dashboard?teamId=team-coach-unassigned',
    ];

    for (const endpoint of endpoints) {
      const response = await page.request.get(endpoint);
      expect([403, 404], endpoint).toContain(response.status());
    }
  });

  test('Coach recebe apenas atletas e associações dos escalões atribuídos', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');

    const athletesResponse = await page.request.get('/api/admin/athletes');
    expect(athletesResponse.status()).toBe(200);
    const athletes = await athletesResponse.json();

    expect(athletes.athletes.some((athlete: { id: string }) => athlete.id === 'athlete-coach-unassigned')).toBe(false);
    const athleteA = athletes.athletes.find((athlete: { id: string }) => athlete.id === 'athlete-a');
    expect(athleteA).toBeDefined();
    expect(athleteA.memberships.map((membership: { team: { id: string } }) => membership.team.id)).toEqual(['team-a']);

    const teamsResponse = await page.request.get('/api/admin/teams');
    expect(teamsResponse.status()).toBe(200);
    const teams = await teamsResponse.json();
    expect(teams.teams.some((team: { id: string }) => team.id === 'team-coach-unassigned')).toBe(false);
  });
});
