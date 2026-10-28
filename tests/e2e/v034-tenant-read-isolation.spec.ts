import { test, expect } from '@playwright/test';

test.describe('v0.34 tenant-scoped read endpoints (synthetic database)', () => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires isolated two-club fixture');

  test('club A dashboard, history and training performance exclude club B', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const dashboard = await page.request.get('/api/dashboard');
    expect(dashboard.status()).toBe(200);
    const dashboardData = await dashboard.json();
    expect(dashboardData.counts.teams).toBeGreaterThanOrEqual(1);
    const history = await page.request.get('/api/athlete-history?athleteId=athlete-b');
    expect([403, 404]).toContain(history.status());
    const localHistory = await page.request.get('/api/athlete-history?athleteId=athlete-a');
    expect(localHistory.status()).toBe(200);
    const performance = await page.request.get('/api/training-performance');
    expect(performance.status()).toBe(200);
    const data = await performance.json();
    expect(data.teams.some((team: { id: string }) => team.id === 'team-b')).toBe(false);
    expect(data.athletes.some((athlete: { athleteId: string }) => athlete.athleteId === 'athlete-b')).toBe(false);
    expect((await page.request.get('/api/training-performance?teamId=team-b')).status()).toBe(403);
  });

  test('club B guardian cannot inherit coordinator dashboard or athlete history access', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=B');
    for (const url of ['/api/dashboard', '/api/training-performance', '/api/athlete-history?athleteId=athlete-a']) {
      expect((await page.request.get(url)).status(), url).toBe(403);
    }
  });
});
