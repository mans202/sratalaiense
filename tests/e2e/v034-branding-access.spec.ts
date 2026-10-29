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
  test('CLUB_MANAGER updates own branding and reads local membership roster', async ({ page }) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER');
    const response = await page.request.patch('/api/clubs/branding', { data: { clubId: 'sra-legacy-club', primaryColor: '#234567', secondaryColor: '#fedcba' } });
    expect(response.status()).toBe(200);
    const club = (await response.json()).club;
    expect(club.primaryColor).toBe('#234567');
    const members = await page.request.get('/api/clubs');
    expect(members.status()).toBe(200);
    const clubs = (await members.json()).clubs;
    const own = clubs.find((item: { id: string }) => item.id === 'sra-legacy-club');
    expect(own.memberships.some((member: { userId: string }) => member.userId === 'test-coach')).toBe(true);
    expect(own.memberships.some((member: { userId: string }) => member.userId === 'test-club-manager')).toBe(true);
  });
  test('CLUB_MANAGER can assign a local member but cannot grant global ADMIN', async ({ page }) => {
    await page.goto('/__test__/session?role=CLUB_MANAGER');
    const assigned = await page.request.put('/api/clubs', { data: { clubId: 'sra-legacy-club', userId: 'test-coach', role: 'COACH' } });
    expect(assigned.status()).toBe(200);
    const forbidden = await page.request.put('/api/clubs', { data: { clubId: 'sra-legacy-club', userId: 'test-coach', role: 'ADMIN' } });
    expect(forbidden.status()).toBe(403);
  });
});
