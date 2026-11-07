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
    expect((await page.request.patch('/api/admin/access', { data: { type: 'user', id: 'test-b-guardian', isActive: false } })).status()).toBe(404);
  });

  test('club A finance manager cannot list or validate club B payment', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    const list = await page.request.get('/api/finance/validations');
    expect(list.status()).toBe(200);
    expect((await list.json()).payments.some((payment: { id: string }) => payment.id === 'tenant-payment-b')).toBe(false);
    expect((await page.request.post('/api/finance/validations', { data: { paymentId: 'tenant-payment-b', decision: 'CONFIRMED' } })).status()).toBe(404);
  });

  test('legacy ADMIN remains club-scoped and can only create users in its own club', async ({ page }) => {
    await page.goto('/__test__/session?role=ADMIN&club=A');
    const users = await page.request.get('/api/admin/users');
    expect(users.status()).toBe(200);
    expect((await users.json()).users.some((u: { id: string }) => u.id === 'test-b-guardian')).toBe(false);

    const foreignCreate = await page.request.post('/api/admin/users', {
      data: { clubId: 'synthetic-club-b', email: 'foreign-create@example.invalid', name: 'Forbidden foreign create', role: 'COACH' },
    });
    expect(foreignCreate.status()).toBe(403);

    const localCreate = await page.request.post('/api/admin/users', {
      data: { email: 'legacy-admin-local-create@example.invalid', name: 'Allowed local create', role: 'COACH' },
    });
    // Email delivery is disabled in CI; 503 proves authorization and validation passed,
    // while the API rolls back the synthetic user instead of persisting an unusable account.
    expect(localCreate.status()).toBe(503);
    expect((await localCreate.json()).error).toBe('Não foi possível enviar o convite');
  });

  test('club A cannot reconcile, preview or retrieve club B financial records', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=COORDINATOR&club=A');
    expect((await page.request.post('/api/finance/reconciliation', {
      data: { paymentId: 'tenant-payment-b', bankReference: 'SYNTHETIC-B-REF', amountCents: 200 },
    })).status()).toBe(404);
    expect((await page.request.get('/api/finance/receipts/tenant-payment-b')).status()).toBe(404);
    const preview = await page.request.post('/api/finance/bank-statement', {
      headers: { 'content-type': 'text/csv' }, data: 'data;referencia;valor\\n2026-10-28;SYNTHETIC-B-REF;2,00',
    });
    expect(preview.status()).toBe(200);
    expect(JSON.stringify(await preview.json())).not.toContain('tenant-payment-b');
  });

  test('club-scoped roles cannot trigger global monthly activation or edit users of another club', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=ADMIN&club=A');
    expect((await page.request.post('/api/finance/activate-month')).status()).toBe(403);
    expect((await page.request.patch('/api/admin/users/test-b-guardian', { data: { name: 'Should never change' } })).status()).toBe(404);
    expect((await page.request.patch('/api/admin/users/test-coordinator', { data: { name: 'Local coordinator may be edited' } })).status()).toBe(200);
  });

  test('club A guardian cannot submit a receipt against club B charge', async ({ page }) => {
    test.skip(process.env.SRA_MULTICLUB_ENABLED !== 'true', 'Requires two synthetic clubs');
    await page.goto('/__test__/session?role=GUARDIAN&club=A');
    const response = await page.request.post('/api/finance/submissions', {
      headers: { 'x-sra-finance-upload': '1' },
      multipart: { chargeId: 'tenant-charge-b', amountCents: '100', method: 'BANK_TRANSFER',
        file: { name: 'proof.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\\n1 0 obj\\n') } },
    });
    expect(response.status()).toBe(404);
  });
});
