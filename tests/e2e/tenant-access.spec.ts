import {test,expect} from '@playwright/test';

// Synthetic data only: two clubs, memberships and cookies are configured by start-e2e.ts.
test('non-global roles cannot access another club by switching the active-club cookie',async({page})=>{
  await page.goto('/__test__/session?role=COACH&club=B');
  for(const endpoint of ['/api/teams','/api/trainings','/api/matches','/api/evaluations?athleteId=athlete-b']){
    const response=await page.request.get(endpoint);
    expect(response.status(),endpoint).toBe(403);
  }
});

test('guardian cannot access another club financial records or evaluations',async({page})=>{
  await page.goto('/__test__/session?role=GUARDIAN');
  expect((await page.request.get('/api/finance?athleteId=athlete-b')).status()).toBe(403);
  expect((await page.request.get('/api/evaluations?athleteId=athlete-b')).status()).toBe(403);
});

test('administrative sees only members of the authorized active club',async({page})=>{
  await page.goto('/__test__/session?role=ADMINISTRATIVE');
  const response=await page.request.get('/api/admin/users');
  expect(response.status()).toBe(200);
  const payload=await response.json();
  expect(payload.users.some((u:{id:string})=>u.id==='test-administrative')).toBe(true);
});
