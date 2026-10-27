import { test, expect } from '@playwright/test';

test.describe('v0.34 branding access and validation', () => {
  test('legacy ADMIN cannot update club branding without CLUB_MANAGER membership', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN');
    const response = await page.request.patch('/api/clubs/branding', { data: { clubId: 'sra-legacy-club', primaryColor: '#123456', secondaryColor: '#abcdef' } });
    expect(response.status()).toBe(403);
  });
  test('COACH cannot update branding or enumerate other members', async ({ page }) => {
    await page.goto('/__test__/session?role=COACH');
    const response = await page.request.patch('/api/clubs/branding', { data: { clubId: 'sra-legacy-club', primaryColor: '#123456', secondaryColor: '#abcdef' } });
    expect(response.status()).toBe(403);
    const clubs = await page.request.get('/api/clubs');
    expect(clubs.status()).toBe(200);
    expect((await clubs.json()).clubs.every((club: { memberships: { userId: string }[] }) => club.memberships.every(member => member.userId === 'test-coach'))).toBe(true);
  });
  test('invalid color values are rejected before writing', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN');
    const response = await page.request.patch('/api/clubs/branding', { data: { clubId: 'sra-legacy-club', primaryColor: 'red', secondaryColor: '#abcdef' } });
    expect(response.status()).toBe(400);
  });
});
