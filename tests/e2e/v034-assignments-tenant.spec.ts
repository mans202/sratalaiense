import { test, expect } from '@playwright/test';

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
