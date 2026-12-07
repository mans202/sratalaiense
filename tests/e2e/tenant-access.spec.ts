import {test,expect} from '@playwright/test';

// Synthetic data only: two clubs, memberships and cookies are configured by start-e2e.ts.
test('non-global roles cannot access another club by switching the active-club cookie',async({page})=>{
  await page.goto('/__test__/session?role=COACH&club=B');
  for(const endpoint of ['/api/teams','/api/trainings','/api/matches','/api/evaluations?athleteId=athlete-b']){
    const response=await page.request.get(endpoint);
    expect(response.status(),endpoint).toBe(403);
  }
});

test('coach athlete list and nested memberships are limited to assigned teams',async({page})=>{
  await page.goto('/__test__/session?role=COACH');
  const response=await page.request.get('/api/admin/athletes');
  expect(response.status()).toBe(200);
  const payload=await response.json();
  const athleteA=payload.athletes.find((athlete:{id:string})=>athlete.id==='athlete-a');
  expect(athleteA).toBeDefined();
  expect(payload.athletes.some((athlete:{id:string})=>athlete.id==='athlete-coach-unassigned')).toBe(false);
  expect(athleteA.memberships.map((membership:{team:{id:string}})=>membership.team.id)).toEqual(['team-a']);
  const assignedTeams=await (await page.request.get('/api/admin/teams')).json();
  const assignedTeamIds=new Set(assignedTeams.teams.map((team:{id:string})=>team.id));
  expect(assignedTeamIds.has('team-coach-unassigned')).toBe(false);
  expect(payload.athletes.every((athlete:{memberships:{team:{id:string}}[]})=>athlete.memberships.every(membership=>assignedTeamIds.has(membership.team.id)))).toBe(true);

  const profileResponse=await page.request.get('/api/athletes/athlete-a/training-summary');
  expect(profileResponse.status(),await profileResponse.text()).toBe(200);
  const profile=await profileResponse.json();
  expect(profile.athlete.teams.map((team:{id:string})=>team.id)).toEqual(['team-a']);
  expect(profile.totalSessions).toBe(1); // COACH can view the assigned team's training session.
  expect(profile.matches.total).toBe(1); // The completed but still-open match sheet is excluded.
  expect(profile.evaluations.some((evaluation:{id:string})=>evaluation.id==='evaluation-unassigned-team-authored')).toBe(false);

  const individualHistory=await page.request.get('/api/athlete-history?athleteId=athlete-a');
  expect(individualHistory.status()).toBe(200);
  const history=await individualHistory.json();
  expect(history.seasons.some((team:{id:string})=>team.id==='team-c')).toBe(false);
  expect(history.matchStats.every((item:{match:{opponent:string}})=>item.match.opponent!=='Jogo de equipa não atribuída')).toBe(true);

  const dashboardResponse=await page.request.get('/api/dashboard');
  expect(dashboardResponse.status(),await dashboardResponse.text()).toBe(200);
  const dashboard=await dashboardResponse.json();
  expect(dashboard.teams.map((team:{id:string})=>team.id)).toEqual(['team-a']);
  expect(dashboard.criterionEvolution.length).toBeGreaterThan(0);
  expect(dashboard.criterionEvolution.every((item:{teamId:string})=>item.teamId==='team-a')).toBe(true);
  expect(dashboard.criterionEvolution.some((item:{teamId:string})=>item.teamId==='team-c')).toBe(false);
});

test('coach authorship does not grant access to evaluations from an unassigned team',async({page})=>{
  test.skip(process.env.SRA_EVALUATION_SCOPE_E2E!=='true','Requires the isolated same-club cross-team evaluation fixture');
  await page.goto('/__test__/session?role=COACH&club=A');
  const response=await page.request.get('/api/evaluations?athleteId=athlete-a');
  expect(response.status()).toBe(200);
  const payload=await response.json();
  expect(payload.evaluations.some((evaluation:{id:string})=>evaluation.id==='evaluation-unassigned-team-authored')).toBe(false);

  const historyResponse=await page.request.get('/api/athlete-history?athleteId=athlete-a');
  expect(historyResponse.status()).toBe(200);
  const history=await historyResponse.json();
  expect(history.seasons.some((team:{id:string})=>team.id==='team-c')).toBe(false);
  expect(history.evaluations.some((evaluation:{id:string})=>evaluation.id==='evaluation-unassigned-team-authored')).toBe(false);
});

test('generic match update cannot reopen a completed match even without player rows',async({page})=>{
  test.skip(process.env.SRA_EVALUATION_SCOPE_E2E!=='true','Requires the isolated completed-match fixture');
  await page.goto('/__test__/session?role=COORDINATOR&club=A');
  const response=await page.request.patch('/api/matches',{
    data:{
      id:'completed-match-no-player-stats',
      opponent:'Jogo concluído sintético',
      kickoff:'2026-11-02T15:00:00.000Z',
      status:'SCHEDULED',
      isHome:true,
    },
  });
  expect(response.status()).toBe(409);
  expect((await response.json()).error).toMatch(/concluído/i);
});

test('guardian cannot access another club financial records or evaluations',async({page})=>{
  await page.goto('/__test__/session?role=GUARDIAN');
  expect((await page.request.get('/api/finance?athleteId=athlete-b')).status()).toBe(403);
  expect((await page.request.get('/api/evaluations?athleteId=athlete-b')).status()).toBe(403);
});

test('administrative sees only members of the authorized active club',async({page})=>{
  await page.goto('/__test__/session?role=ADMINISTRATIVE');
  const response=await page.request.get('/api/admin/users?page=1&pageSize=100');
  expect(response.status()).toBe(200);
  const payload=await response.json();
  expect(payload.users.some((u:{id:string})=>u.id==='test-administrative')).toBe(true);
});

test('opponent clubs and match statistics reject an unauthorized club selection with flag OFF or ON',async({page})=>{
  await page.goto('/__test__/session?role=COACH&club=B');
  for(const url of ['/api/opponent-clubs','/api/match-stats?teamId=team-a']){
    expect((await page.request.get(url)).status(),url).toBe(403);
  }
  expect((await page.request.post('/api/opponent-clubs',{data:{name:'Cross tenant'}})).status()).toBe(403);
  expect((await page.request.patch('/api/opponent-clubs',{data:{id:'opponent-a',name:'Cross tenant'}})).status()).toBe(403);
});

test('announcements fail closed without authorized club and block legacy writes from non-global users',async({page})=>{
  await page.goto('/__test__/session?role=COACH&club=B');
  expect((await page.request.get('/api/announcements')).status()).toBe(403);
  expect((await page.request.post('/api/announcements',{data:{title:'Unauthorized',body:'Not published',audience:'TEAM',teamId:'team-a',intent:'PUBLISH'}})).status()).toBe(403);
});

test('club A staff cannot read another club match statistics or opponents',async({page})=>{
  test.skip(process.env.SRA_MULTICLUB_ENABLED!=='true','Requires synthetic club B');
  await page.goto('/__test__/session?role=COORDINATOR&club=A');
  expect((await page.request.get('/api/match-stats?teamId=team-b')).status()).toBe(404);
  const response=await page.request.get('/api/opponent-clubs');
  expect(response.status()).toBe(200);
  expect((await response.json()).clubs.some((club:{id:string})=>club.id==='opponent-b')).toBe(false);
});

// Single-club membership regression consolidated from v0.35.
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
