import {test,expect} from '@playwright/test';

for (const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH']) {
 test(role+' can create club athletes, age groups and associations',async({page},info)=>{
  await page.goto('/__test__/session?role='+role);
  await page.goto('/admin/desporto');
  await expect(page.getByRole('heading',{name:'Atletas e equipas',exact:true})).toBeVisible();
  const unique=role+' '+info.project.name+' '+Date.now();
  const teamResponse=await page.request.post('/api/admin/teams',{data:{name:unique,season:'2026/2027',clubId:'forged-club'}});
  expect(teamResponse.status()).toBe(201);
  const {team}=await teamResponse.json();
  expect(team.clubId).toBe('sra-legacy-club');
  // Refresh the page so the newly created team appears in the coach's required team selector.
  await page.reload();
  await expect(page.getByRole('heading',{name:'Atletas e equipas',exact:true})).toBeVisible();
  await page.getByLabel('Nome completo',{exact:true}).fill(unique);
  if(role==='COACH') await page.getByLabel(/Associar ao escalão/).selectOption(team.id);
  const [athleteResponse]=await Promise.all([
   page.waitForResponse(r=>r.url().endsWith('/api/admin/athletes')&&r.request().method()==='POST'),
   page.getByRole('button',{name:'Registar atleta',exact:true}).click()
  ]);
  expect(athleteResponse.status()).toBe(201);
  const {athlete}=await athleteResponse.json();
  expect(athlete.clubId).toBe('sra-legacy-club');
  if(role==='COACH'){
   const coachAthletes=await (await page.request.get('/api/admin/athletes')).json();
   const createdAthlete=coachAthletes.athletes.find((item:{id:string})=>item.id===athlete.id);
   expect(createdAthlete?.memberships.some((membership:{teamId:string})=>membership.teamId===team.id)).toBe(true);
  }
  else expect((await page.request.post('/api/admin/assignments',{data:{kind:'athlete',teamId:team.id,targetId:athlete.id}})).status()).toBe(200);
  const coachAssignment=await page.request.post('/api/admin/assignments',{data:{kind:'coach',teamId:team.id,targetId:'test-coach'}});
  expect(coachAssignment.status()).toBe(role==='COACH'?403:200);
  await page.getByRole('tab',{name:'Equipas',exact:true}).click();
  await expect(page.getByRole('button',{name:'+ Criar equipa',exact:true})).toBeEnabled();
  await page.getByRole('tab',{name:'Associações',exact:true}).click();
  await expect(page.getByRole('button',{name:'Associar atleta',exact:true})).toBeVisible();
  const assignments=await (await page.request.get('/api/admin/assignments')).json();
  expect(assignments.memberships).toContainEqual(expect.objectContaining({teamId:team.id,athleteId:athlete.id}));
  if(role==='COACH'){
   expect((await page.request.patch('/api/admin/teams',{data:{id:team.id,name:'Changed',season:'2026/2027'}})).status()).toBe(403);
   expect((await page.request.patch('/api/admin/athletes',{data:{id:athlete.id,name:'Changed',photoDataUrl:null}})).status()).toBe(200);
   const coachAthletes=await (await page.request.get('/api/admin/athletes')).json();
   expect(coachAthletes.athletes.some((a:{id:string})=>a.id==='athlete-b')).toBe(false);
   expect((await page.request.patch('/api/admin/athletes',{data:{id:'athlete-b',name:'Unauthorized change',photoDataUrl:null}})).status()).toBe(404);
   expect((await page.request.delete('/api/admin/assignments',{data:{kind:'athlete',teamId:team.id,targetId:athlete.id}})).status()).toBe(403);
   await page.goto('/admin/utilizadores');
   await expect(page).toHaveURL(/area-reservada/);
  }
  await page.context().addCookies([{name:'sra_active_club',value:'forged-club',url:'http://127.0.0.1:3101'}]);
  expect((await page.request.post('/api/admin/teams',{data:{name:unique,season:'2026/2027'}})).status()).toBe(403);
 });
 test(role+' cannot associate athletes, coaches or teams from another club',async({page})=>{
  test.skip(process.env.SRA_MULTICLUB_ENABLED!=='true','Requires two isolated clubs');
  await page.goto('/__test__/session?role='+role);
  expect((await page.request.post('/api/admin/assignments',{data:{kind:'athlete',teamId:'team-a',targetId:'athlete-b'}})).status()).toBe(403);
  expect((await page.request.post('/api/admin/assignments',{data:{kind:'athlete',teamId:'team-b',targetId:'athlete-a'}})).status()).toBe(404);
  expect((await page.request.post('/api/admin/assignments',{data:{kind:'coach',teamId:'team-b',targetId:'test-coach'}})).status()).toBe(404);
  const athletes=await (await page.request.get('/api/admin/athletes')).json();
  expect(athletes.athletes.some((a:{id:string})=>a.id==='athlete-b')).toBe(false);
  const teams=await (await page.request.get('/api/admin/teams')).json();
  expect(teams.teams.some((t:{id:string})=>t.id==='team-b')).toBe(false);
  const assignments=await (await page.request.get('/api/admin/assignments')).json();
  expect(assignments.memberships.some((m:{teamId:string})=>m.teamId==='team-b')).toBe(false);
 });
}

test('GUARDIAN can only view linked athletes and cannot create or manage sports data',async({page})=>{
 await page.goto('/__test__/session?role=GUARDIAN');
 const athletes=await (await page.request.get('/api/admin/athletes')).json();
 expect(athletes.athletes.map((a:{id:string})=>a.id)).toEqual(['athlete-a']);
 expect(athletes.guardians).toEqual([]);
 const teams=await (await page.request.get('/api/admin/teams')).json();
 // A guardian sees the linked athlete's team(s), never another athlete's team.
  const guardianTeamIds=teams.teams.map((t:{id:string})=>t.id);
  expect(guardianTeamIds).toContain('team-a');
  expect(guardianTeamIds).not.toContain('team-b');
  expect(guardianTeamIds.every((id:string)=>id==='team-a'||id==='team-coach-unassigned')).toBe(true);
 expect((await page.request.post('/api/admin/teams',{data:{name:'Forbidden team',season:'2026/2027'}})).status()).toBe(403);
 expect((await page.request.post('/api/admin/athletes',{data:{name:'Forbidden athlete'}})).status()).toBe(403);
 expect((await page.request.post('/api/admin/assignments',{data:{kind:'athlete',teamId:'team-a',targetId:'athlete-a'}})).status()).toBe(403);
 expect((await page.request.patch('/api/admin/athletes',{data:{id:'athlete-a',name:'Forbidden edit'}})).status()).toBe(403);
 const assignments=await (await page.request.get('/api/admin/assignments')).json();
 expect(assignments.memberships).toContainEqual(expect.objectContaining({teamId:'team-a',athleteId:'athlete-a'}));
 expect(assignments.memberships.every((m:{athleteId:string})=>m.athleteId==='athlete-a')).toBe(true);
 expect(assignments.coaches).toEqual([]);
 if(process.env.SRA_MULTICLUB_ENABLED==='true'){
  expect((await page.request.post('/api/admin/assignments',{data:{kind:'athlete',teamId:'team-b',targetId:'athlete-b'}})).status()).toBe(403);
  const crossClubAthletes=await (await page.request.get('/api/admin/athletes')).json();
  expect(crossClubAthletes.athletes.some((a:{id:string})=>a.id==='athlete-b')).toBe(false);
 }
});

for (const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH']) {
 test(role+' rejects invalid sports seasons without creating teams', async ({page}) => {
  await page.goto('/__test__/session?role='+role);
  for (const season of ['2026/2026','2026/2028','2027/2026','2026-2027']) {
   const response=await page.request.post('/api/admin/teams',{data:{name:'Invalid season',season}});
   expect(response.status(),season).toBe(400);
  }
 });
}

for (const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH']) {
 test(role+' rejects malformed assignment identifiers without mutation',async({page})=>{
  await page.goto('/__test__/session?role='+role);
  for(const data of [
   {kind:'athlete',teamId:'',targetId:'test-athlete'},
   {kind:'athlete',teamId:'a'.repeat(101),targetId:'test-athlete'},
   {kind:'coach',teamId:'test-team',targetId:'b'.repeat(101)},
   {kind:'invalid',teamId:'test-team',targetId:'test-athlete'}
  ]) expect((await page.request.post('/api/admin/assignments',{data})).status()).toBe(400);
 });
}

for(const role of ['CLUB_MANAGER','ADMIN','COORDINATOR','ADMINISTRATIVE','COACH']){
 test(role+' validates invalid sports season in UI',async({page})=>{
  await page.goto('/__test__/session?role='+role);
  await page.goto('/admin/desporto');
  await page.getByRole('tab',{name:'Equipas',exact:true}).click();
  await page.getByLabel('Época', {exact:true}).fill('2026/2028');
  await expect(page.getByRole('button',{name:'+ Criar equipa',exact:true})).toBeDisabled();
  await page.getByLabel('Época',{exact:true}).fill('2026/2027');
  await expect(page.getByRole('button',{name:'+ Criar equipa',exact:true})).toBeEnabled();
 });
}
