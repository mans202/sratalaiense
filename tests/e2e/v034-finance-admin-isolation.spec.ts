import { test, expect } from '@playwright/test';

test.describe('v0.34 administrative and financial tenant authorization', () => {
  test('club B guardian membership cannot inherit coordinator finance validation privileges', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=B');
    expect((await page.request.get('/api/finance/validations')).status()).toBe(403);
    expect((await page.request.post('/api/finance/validations', { data: { paymentId: 'tenant-payment-b', decision: 'CONFIRMED' } })).status()).toBe(403);
  });

  test('club B guardian membership cannot inherit coordinator user administration or access activation', async ({ page }) => {
    await page.goto('/__test__/session?role=COORDINATOR&club=B');
    expect((await page.request.get('/api/admin/users')).status()).toBe(403);
    expect((await page.request.patch('/api/admin/access', { data: { type: 'athlete', id: 'athlete-a', isActive: false } })).status()).toBe(403);
  });

  test('club A coordinator cannot deactivate club B athlete or guardian account', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    expect((await page.request.patch('/api/admin/access', { data: { type: 'athlete', id: 'athlete-b', isActive: false } })).status()).toBe(404);
    expect((await page.request.patch('/api/admin/access', { data: { type: 'user', id: 'test-other-guardian', isActive: false } })).status()).toBe(404);
  });

  test('club A guardian cannot submit a receipt against club B charge', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    const response = await page.request.post('/api/finance/submissions', {
      headers: { 'x-sra-finance-upload': '1' },
      multipart: { chargeId: 'tenant-charge-b', amountCents: '100', method: 'BANK_TRANSFER',
        file: { name: 'proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\\n1 0 obj\\n') } },
    });
    expect(response.status()).not.toBe(201);
  });
});
