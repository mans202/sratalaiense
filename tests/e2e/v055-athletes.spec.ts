import { expect, test } from '@playwright/test';

test.describe('v0.55 athlete active state permissions', () => {
  test('assigned coach and club manager can deactivate/reactivate; other roles and clubs are denied', async ({ page }) => {
    const changeState = async (role: string, athleteId: string, isActive: boolean) => {
      await page.goto('/__test__/session?role=' + role);
      return page.request.patch('/api/admin/access', {
        data: { type: 'athlete', id: athleteId, isActive },
      });
    };

    // The coach is assigned to team-a and may manage only its athlete.
    const coachDeactivate = await changeState('COACH', 'athlete-a', false);
    expect(coachDeactivate.status(), await coachDeactivate.text()).toBe(200);
    const coachReactivate = await changeState('COACH', 'athlete-a', true);
    expect(coachReactivate.status(), await coachReactivate.text()).toBe(200);

    // Athlete B is outside the coach's team and, in multi-club mode, outside the club.
    const coachOtherAthlete = await changeState('COACH', 'athlete-b', false);
    expect([403, 404]).toContain(coachOtherAthlete.status());

    const managerDeactivate = await changeState('CLUB_MANAGER', 'athlete-a', false);
    expect(managerDeactivate.status(), await managerDeactivate.text()).toBe(200);
    const managerReactivate = await changeState('CLUB_MANAGER', 'athlete-a', true);
    expect(managerReactivate.status(), await managerReactivate.text()).toBe(200);

    const coordinatorDeactivate = await changeState('COORDINATOR', 'athlete-a', false);
    expect(coordinatorDeactivate.status(), await coordinatorDeactivate.text()).toBe(200);
    const coordinatorReactivate = await changeState('COORDINATOR', 'athlete-a', true);
    expect(coordinatorReactivate.status(), await coordinatorReactivate.text()).toBe(200);

    const adminDeactivate = await changeState('ADMIN', 'athlete-a', false);
    expect(adminDeactivate.status(), await adminDeactivate.text()).toBe(200);
    const adminReactivate = await changeState('ADMIN', 'athlete-a', true);
    expect(adminReactivate.status(), await adminReactivate.text()).toBe(200);

    for (const role of ['ADMINISTRATIVE', 'GUARDIAN']) {
      const denied = await changeState(role, 'athlete-a', false);
      expect(denied.status(), role + ' must not change athlete status').toBe(403);
    }

    // Leave the shared synthetic fixture active for the other viewport projects.
    await changeState('ADMIN', 'athlete-a', true);
  });
});
