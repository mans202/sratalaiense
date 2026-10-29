import {test,expect} from '@playwright/test';
test('all local roles are scoped without a club cookie and cannot switch clubs',async({page})=>{
 for(const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN']){
  await page.goto('/__test__/session?role='+role);
  await page.context().clearCookies({name:'sra_active_club'});
  const r=await page.request.get('/api/clubs');
  expect(r.status()).toBe(200);
  expect((await r.json()).clubs.map((c:{id:string})=>c.id)).toEqual(['sra-legacy-club']);
  await page.context().addCookies([{name:'sra_active_club',value:'forged-club',url:'http://127.0.0.1:3101'}]);
  expect((await page.request.get('/api/teams')).status()).toBe(403);
 }
});
