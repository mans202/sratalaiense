import { test, expect } from '@playwright/test';

test.describe('v0.32 tenant HTTP isolation (synthetic only)', () => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires isolated opt-in tenant fixture');

  test('dashboard API scopes tenant, assigned coach teams, area permissions and evaluation visibility', async ({ page }) => {
    test.skip(process.env.SRA_DASHBOARD_TENANT_E2E !== 'true', 'Requires the dedicated synthetic dashboard tenant fixture');

    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const coordinatorResponse = await page.request.get('/api/dashboard');
    expect(coordinatorResponse.status(), await coordinatorResponse.text()).toBe(200);
    const coordinator = await coordinatorResponse.json();
    expect(coordinator.scope).toBe('CLUB');
    // team-c is added by the v0.59 same-club isolation fixture; coordinators can see every club team.
    expect(coordinator.availableTeams.map((team: { id: string }) => team.id)).toEqual(['team-a', 'team-c']);
    expect(coordinator.availableSeasons).toEqual(['2026/2027']);
    expect(coordinator.teams.map((team: { id: string }) => team.id)).toEqual(['team-a', 'team-c']);
    expect(coordinator.counts).toMatchObject({ teams: 2, athletes: 1, evaluations: 4, published: 1, drafts: 3 });
    expect(coordinator.training).toMatchObject({ sessions: 2, completed: 2, recorded: 2, attended: 2 });
    expect(coordinator.matches).toMatchObject({ total: 2, completed: 2, goalsFor: 4, goalsAgainst: 1 });
    expect(coordinator.playerLeaders).toHaveLength(2); // atleta-a aparece uma vez por cada equipa do clube.
    expect(coordinator.playerLeaders.every((item: { athleteId: string }) => item.athleteId === 'athlete-a')).toBe(true);
    expect(coordinator.recent.map((item: { id: string }) => item.id).sort()).toEqual([
      'evaluation-dashboard-a-coach-draft',
      'evaluation-dashboard-a-coordinator-draft',
      'evaluation-dashboard-a-published',
      'evaluation-unassigned-team-authored',
    ]);
    expect(JSON.stringify(coordinator)).not.toContain('team-b');
    expect(JSON.stringify(coordinator)).not.toContain('athlete-b');
    expect((await page.request.get('/api/dashboard?teamId=team-b')).status()).toBe(403);
    expect((await page.request.get('/api/dashboard?teamId=team-a')).status()).toBe(200);

    await page.goto('/__test__/session?role=COACH&club=A');
    const coachResponse = await page.request.get('/api/dashboard');
    expect(coachResponse.status(), await coachResponse.text()).toBe(200);
    const coach = await coachResponse.json();
    expect(coach.scope).toBe('ASSIGNED_TEAMS');
    expect(coach.availableTeams.map((team: { id: string }) => team.id)).toEqual(['team-a']);
    expect(coach.teams.map((team: { id: string }) => team.id)).toEqual(['team-a']);
    expect(coach.counts).toMatchObject({ teams: 1, athletes: 1, evaluations: 2, published: 1, drafts: 1 });
    expect(coach.recent.map((item: { id: string }) => item.id).sort()).toEqual([
      'evaluation-dashboard-a-coach-draft',
      'evaluation-dashboard-a-published',
    ]);
    expect(coach.permissions.training).toBe(true);
    expect(coach.training).toMatchObject({ sessions: 1, completed: 1, recorded: 1, attended: 1 });
    expect(coach.attendanceTrend).toMatchObject([{ month: '2026-11', recorded: 1, attended: 1, rate: 100 }]);
    expect(coach.teams[0].trainings).toMatchObject({ sessions: 1, completed: 1, recorded: 1, attended: 1 });
    expect(coach.matches.total).toBe(1);
    expect(coach.playerLeaders.map((item: { athleteId: string }) => item.athleteId)).toEqual(['athlete-a']);
    expect((await page.request.get('/api/dashboard?teamId=team-b')).status()).toBe(403);

    await page.goto('/__test__/session?role=ADMINISTRATIVE&club=A');
    const restrictedResponse = await page.request.get('/api/dashboard');
    expect(restrictedResponse.status(), await restrictedResponse.text()).toBe(200);
    const restricted = await restrictedResponse.json();
    expect(restricted.permissions).toMatchObject({
      teams: false, athletes: false, evaluations: false, training: true, matches: false, playerStats: false,
    });
    expect(restricted.availableTeams).toEqual([]);
    expect(restricted.availableSeasons).toEqual([]);
    expect(restricted.counts).toMatchObject({
      teams: null, athletes: null, coaches: null, evaluations: null, published: null, drafts: null,
    });
    expect(restricted.training).toMatchObject({ sessions: 2, recorded: 2, attended: 2 });
    expect(restricted.matches).toBeNull();
    expect(restricted.evaluationTrend).toEqual([]);
    expect(restricted.recent).toEqual([]);
    expect(restricted.playerLeaders).toEqual([]);
    expect(restricted.teams).toEqual([]);
    expect(JSON.stringify(restricted)).not.toContain('team-a');
    expect(JSON.stringify(restricted)).not.toContain('athlete-a');
    expect(JSON.stringify(restricted)).not.toContain('evaluation-dashboard');

    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    expect((await page.request.get('/api/dashboard')).status()).toBe(403);

    await page.goto('/__test__/session?role=SUPER_ADMIN');
    const globalResponse = await page.request.get('/api/dashboard');
    expect(globalResponse.status(), await globalResponse.text()).toBe(200);
    const global = await globalResponse.json();
    expect(global.scope).toBe('GLOBAL');
    expect(new Set(global.availableTeams.map((team: { id: string }) => team.id))).toEqual(new Set(['team-a', 'team-b', 'team-c']));
    expect(new Set(global.teams.map((team: { id: string }) => team.id))).toEqual(new Set(['team-a', 'team-b', 'team-c']));
  });

  test('club A rejects B team, match, opponent and training identifiers across HTTP methods', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const forbiddenGets = [
      '/api/matches?teamId=team-b',
      '/api/trainings?teamId=team-b&month=2026-11',
    ];
    for (const url of forbiddenGets)
      expect((await page.request.get(url)).status(), url).toBe(403);

    // The stats endpoint deliberately returns 404 to avoid revealing another club's team existence.
    expect((await page.request.get('/api/match-stats?teamId=team-b')).status()).toBe(404);
    const matches = await page.request.get('/api/matches');
    expect(matches.status()).toBe(200);
    const payload = await matches.json();
    expect(payload.matches.some((m: { id: string }) => m.id === 'match-b')).toBe(false);
    expect(payload.teams.some((t: { id: string }) => t.id === 'team-b')).toBe(false);
    expect(payload.athletes.some((a: { id: string }) => a.id === 'athlete-b')).toBe(false);

    const opponents = await page.request.get('/api/opponent-clubs');
    expect(opponents.status()).toBe(200);
    expect((await opponents.json()).clubs.some((c: { id: string }) => c.id === 'opponent-b')).toBe(false);

    const matchData = { teamId: 'team-b', opponent: 'Cross club', kickoff: '2026-11-05T10:00:00.000Z', opponentClubId: 'opponent-b' };
    expect((await page.request.post('/api/matches', { data: matchData })).status()).toBe(403);
    expect((await page.request.patch('/api/matches', { data: { id: 'match-b', ...matchData } })).status()).toBe(404);
    expect((await page.request.patch('/api/matches', { data: { id: 'match-a', action: 'player', athleteId: 'athlete-b' } })).status()).not.toBe(200);

    expect((await page.request.patch('/api/trainings', { data: { id: 'training-b', action: 'attendance', athleteId: 'athlete-b' } })).status()).toBe(403);
    expect((await page.request.delete('/api/trainings', { data: { id: 'training-b' } })).status()).toBe(403);

    expect((await page.request.post('/api/opponent-clubs', { data: { name: 'Local A synthetic' } })).status()).toBe(201);
    expect((await page.request.patch('/api/opponent-clubs', { data: { id: 'opponent-b', name: 'Forbidden edit' } })).status()).toBe(404);
    const training = await page.request.get('/api/trainings?month=2026-11');
    expect(training.status()).toBe(200);
    expect((await training.json()).sessions.some((t: { id: string }) => t.id === 'training-b')).toBe(false);
  });

  test('club A cannot access club B financial payments or private receipts', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const key = 'crossclubpaytest001';
    const payment = await page.request.post('/api/finance/payments', {
      headers: { 'idempotency-key': key },
      data: { chargeId: 'tenant-charge-b', amountCents: 100, method: 'CASH' },
    });
    expect([403, 404].includes(payment.status())).toBe(true);
    const receipt = await page.request.post('/api/finance/receipts', {
      headers: { 'x-sra-finance-upload': '1' },
      multipart: { paymentId: 'tenant-payment-b', file: { name: 'receipt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') } },
    });
    expect([400, 403, 404, 503].includes(receipt.status())).toBe(true);
    const notices = await page.request.get('/api/announcements');
    expect(notices.status()).toBe(200);
    expect((await notices.json()).items.every((n: { clubId?: string }) => !n.clubId || n.clubId === 'sra-legacy-club')).toBe(true);
    const publish = await page.request.post('/api/announcements', { headers: { 'idempotency-key': 'crossclubnotice001' }, data: { title: 'Cross tenant notice', body: 'Synthetic isolation test', audience: 'TEAM', teamId: 'team-b', intent: 'DRAFT' } });
    expect(publish.status()).toBe(403);
  });

  test('club B guardian membership cannot inherit coordinator privileges from club A', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=B');
    for (const url of ['/api/matches', '/api/trainings', '/api/match-stats?teamId=team-b', '/api/opponent-clubs']) {
      expect((await page.request.get(url)).status(), url).toBe(403);
    }
    expect((await page.request.post('/api/opponent-clubs', { data: { name: 'Forbidden B' } })).status()).toBe(403);
    expect((await page.request.patch('/api/opponent-clubs', { data: { id: 'opponent-b', name: 'Forbidden B' } })).status()).toBe(403);
    expect((await page.request.post('/api/matches', { data: { teamId: 'team-b', opponent: 'Test B', kickoff: '2026-11-05T10:00:00.000Z' } })).status()).toBe(403);
    expect((await page.request.patch('/api/matches', { data: { id: 'match-b' } })).status()).toBe(403);
    expect((await page.request.patch('/api/trainings', { data: { id: 'training-b' } })).status()).toBe(403);
    expect((await page.request.delete('/api/trainings', { data: { id: 'training-b' } })).status()).toBe(403);
  });
});

// Consolidated from v034-assignments-tenant.spec.ts; original scenarios preserved.
test.describe('v0.34 roster and coach HTTP isolation (isolated tenant fixture)', () => {
  test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires isolated multi-club E2E database');

  test('club A cannot assign club B athlete or team', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const otherAthlete = await page.request.post('/api/admin/assignments', { data: { kind: 'athlete', teamId: 'team-a', targetId: 'athlete-b' } });
    expect(otherAthlete.status()).toBe(403);
    const otherTeam = await page.request.post('/api/admin/assignments', { data: { kind: 'athlete', teamId: 'team-b', targetId: 'athlete-a' } });
    expect(otherTeam.status()).toBe(404);
    const deleteOther = await page.request.delete('/api/admin/assignments', { data: { kind: 'athlete', teamId: 'team-b', targetId: 'athlete-b' } });
    expect(deleteOther.status()).toBe(404);
  });

  test('club A cannot enumerate or edit club B assignments', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const response = await page.request.get('/api/admin/assignments');
    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.memberships.every((item: { teamId: string }) => item.teamId !== 'team-b')).toBe(true);
    expect(data.coaches.every((item: { teamId: string }) => item.teamId !== 'team-b')).toBe(true);
    const coach = await page.request.post('/api/admin/assignments', { data: { kind: 'coach', teamId: 'team-b', targetId: 'coach-a' } });
    expect(coach.status()).toBe(404);
  });
});

// Consolidated from v034-tenant-read-isolation.spec.ts; original scenarios preserved.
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
