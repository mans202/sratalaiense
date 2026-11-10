import { test, expect } from '@playwright/test';

test('planning page is responsive and loads without client-side exceptions', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  await page.goto('/admin/desporto/planeamento');
  await expect(page.getByRole('heading', { name: 'Planos de treino' })).toBeVisible();
  await expect(page.getByLabel('Equipa e época')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Calendário de treinos e jogos' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBe(false);
});


test('training calendar is an operational view and sends planning to the season plan', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  await page.goto('/treinos');
  await expect(page.getByRole('heading', { name: 'Calendário desportivo' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir planeamento da época/ })).toHaveAttribute('href', '/admin/desporto/planeamento');
  await expect(page.getByRole('button', { name: /Planear treino/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Editar sessão de treino' })).toHaveCount(0);
  await expect(page.getByLabel('Duração prevista (minutos)')).toHaveCount(0);
  await expect(page.getByLabel('Microciclo associado')).toHaveCount(0);
  await expect(page.getByLabel('Objetivos / plano')).toHaveCount(0);
});

test('planning API rejects unassigned coaches and guardians on writes', async ({ page }) => {
  for (const role of ['GUARDIAN', 'COACH']) {
    await page.goto('/__test__/session?role=' + role);
    const response = await page.request.post('/api/admin/planning', { data: {
      teamId: 'team-b', kind: 'MACRO', name: 'Não autorizado', startsAt: '2026-07-01', endsAt: '2027-06-30'
    } });
    expect(response.status()).toBe(403);
  }
});

test('planning API rejects foreign team and parent IDs', async ({ page }) => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires tenant fixtures');
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  const result = await page.request.post('/api/admin/planning', { data: {
    teamId: 'synthetic-team-b', kind: 'MACRO', name: 'Fora do clube', startsAt: '2026-07-01', endsAt: '2027-06-30'
  } });
  expect(result.status()).toBe(403);
  const foreignParent = await page.request.post('/api/admin/planning', { data: {
    teamId: 'team-a', kind: 'MESO', parentId: 'foreign-cycle', name: 'Ciclo inválido', startsAt: '2026-08-01', endsAt: '2026-09-01'
  } });
  expect(foreignParent.status()).toBe(400);
});


test('training month range includes local midnight when it falls in the previous UTC month', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');
  const created = await page.request.post('/api/trainings', { data: {
    teamId: 'team-a',
    startsAt: '2026-08-31T23:30:00.000Z',
    durationMinutes: 90,
    volumeUnit: 'min',
    volumeValue: 90,
  } });
  expect(created.status()).toBe(201);
  const { session } = await created.json();

  try {
    const params = new URLSearchParams({
      month: '2026-09',
      teamId: 'team-a',
      from: '2026-08-31T23:00:00.000Z',
      to: '2026-09-30T23:00:00.000Z',
    });
    const response = await page.request.get('/api/trainings?' + params.toString());
    expect(response.status()).toBe(200);
    expect((await response.json()).sessions.some((item: { id: string }) => item.id === session.id)).toBe(true);

    const invalidRange = await page.request.get('/api/trainings?' + new URLSearchParams({
      month: '2026-09',
      from: '2026-08-31T23:00:00.000Z',
    }).toString());
    expect(invalidRange.status()).toBe(400);
  } finally {
    expect((await page.request.delete('/api/trainings', { data: { id: session.id } })).status()).toBe(200);
  }
});


test('a training created inside a microcycle is returned by the operational calendar', async ({ page }) => {
  await page.goto('/__test__/session?role=CLUB_MANAGER');

  const createdCycles: string[] = [];
  let trainingId = '';
  try {
    const macroResponse = await page.request.post('/api/admin/planning', { data: {
      teamId: 'team-a', kind: 'MACRO', name: 'E2E Macrocycle',
      startsAt: '2026-01-01', endsAt: '2030-12-31',
    } });
    expect(macroResponse.status()).toBe(201);
    const macro = (await macroResponse.json()).cycle;
    createdCycles.push(macro.id);

    const mesoResponse = await page.request.post('/api/admin/planning', { data: {
      teamId: 'team-a', kind: 'MESO', parentId: macro.id, name: 'E2E Mesocycle',
      startsAt: '2026-01-01', endsAt: '2030-12-31',
    } });
    expect(mesoResponse.status()).toBe(201);
    const meso = (await mesoResponse.json()).cycle;
    createdCycles.push(meso.id);

    const microResponse = await page.request.post('/api/admin/planning', { data: {
      teamId: 'team-a', kind: 'MICRO', parentId: meso.id, name: 'E2E Microcycle',
      startsAt: '2026-01-01', endsAt: '2030-12-31',
    } });
    expect(microResponse.status()).toBe(201);
    const micro = (await microResponse.json()).cycle;
    createdCycles.push(micro.id);

    const sessionResponse = await page.request.post('/api/trainings', { data: {
      teamId: 'team-a', planningCycleId: micro.id,
      startsAt: '2026-11-10T18:00:00.000Z', durationMinutes: 90,
      objectives: 'E2E microcycle session', volumeUnit: 'min', volumeValue: 90,
    } });
    expect(sessionResponse.status()).toBe(201);
    const session = (await sessionResponse.json()).session;
    trainingId = session.id;
    expect(session.planningCycleId).toBe(micro.id);

    const calendarResponse = await page.request.get('/api/trainings?teamId=team-a&month=2026-11');
    expect(calendarResponse.status()).toBe(200);
    const calendar = await calendarResponse.json();
    const calendarSession = calendar.sessions.find((item: { id: string }) => item.id === trainingId);
    expect(calendarSession).toBeTruthy();
    expect(calendarSession.planningCycleId).toBe(micro.id);
  } finally {
    if (trainingId) {
      expect((await page.request.delete('/api/trainings', { data: { id: trainingId } })).status()).toBe(200);
    }
    for (const id of createdCycles.reverse()) {
      expect((await page.request.delete('/api/admin/planning', { data: { id } })).status()).toBe(200);
    }
  }
});
