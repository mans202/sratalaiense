import { test, expect } from '@playwright/test';

test('SUPER_ADMIN can use global read APIs and administration pages without a club selector', async ({ page }) => {
  await page.goto('/__test__/session?role=SUPER_ADMIN');
  await page.context().clearCookies({ name: 'sra_active_club' });
  for (const path of ['/api/auth/me', '/api/clubs', '/api/admin/users', '/api/dashboard',
    '/api/teams', '/api/evaluation-athletes', '/api/matches', '/api/training-performance',
    '/api/announcements', '/api/finance/athletes', '/api/athlete-history?athleteId=athlete-a',
    '/api/athletes/athlete-a/training-summary', '/api/match-stats?teamId=team-a']) {
    expect((await page.request.get(path)).status(), path).toBe(200);
  }
  for (const path of ['/admin/clubes', '/admin/desporto', '/admin/utilizadores', '/treinos', '/meus-atletas', '/avisos']) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path + '$'));
    await expect(page.getByRole('heading', { name: 'Acesso reservado', exact: true })).toHaveCount(0);
  }
  await expect(page.getByLabel('Testar como outro perfil:')).toBeVisible();
});
test('only SUPER_ADMIN may start impersonation, and the session can return to the administrator', async ({ page }) => {
  await page.goto('/__test__/session?role=ADMIN');
  const denied = await page.request.post('/api/auth/impersonate', { headers: { Origin: new URL(page.url()).origin }, form: { userId: 'test-coach' }, maxRedirects: 0 });
  expect(denied.status()).toBe(403);
  await page.goto('/__test__/session?role=SUPER_ADMIN');
  const rejectedOrigins: Record<string, string>[] = [{}, { Origin: 'https://evil.example' }];
  for (const headers of rejectedOrigins) {
    const blocked = await page.request.post('/api/auth/impersonate', { headers, form: { userId: 'test-coach' }, maxRedirects: 0 });
    expect(blocked.status()).toBe(403);
  }
  const assumed = await page.request.post('/api/auth/impersonate', { headers: { Origin: new URL(page.url()).origin }, form: { userId: 'test-coach' }, maxRedirects: 0 });
  expect(assumed.status()).toBe(303);
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);
  expect((await (await page.request.get('/api/auth/me')).json()).user.role).toBe('COACH');
  expect((await page.request.get('/api/clubs')).status()).toBe(403);
  const stopped = await page.request.post('/api/auth/stop-impersonation', { headers: { Origin: new URL(page.url()).origin }, maxRedirects: 0 });
  expect(stopped.status()).toBe(303);
  expect((await (await page.request.get('/api/auth/me')).json()).user.role).toBe('SUPER_ADMIN');
});
test('local ADMIN cannot read another club through notice detail, athlete summary or server-rendered profiles', async ({ page }) => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires the two-club synthetic fixture');
  await page.goto('/__test__/session?role=ADMIN&club=A');
  expect((await page.request.get('/api/athletes/athlete-b/training-summary')).status()).toBe(404);
  await page.goto('/meus-atletas');
  await expect(page.locator('a[href="/atleta/athlete-b/treinos"]')).toHaveCount(0);
  const listing = await (await page.request.get('/api/announcements')).json();
  const first = listing.items?.[0];
  expect(first).toBeTruthy();
  await page.goto('/__test__/session?role=ADMIN&club=B');
  expect((await page.request.get('/api/announcements/' + first.id)).status()).toBe(403);
});
