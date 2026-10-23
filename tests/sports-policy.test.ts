import assert from 'node:assert/strict';
import test from 'node:test';
import {canAccessAthlete,canAccessDashboard,canSeeAthleteDraft} from '../lib/sports-policy';
const admin={id:'admin',role:'ADMIN'};
const assigned={id:'coach-1',role:'COACH'};
const other={id:'coach-2',role:'COACH'};
const guardian={id:'guardian',role:'GUARDIAN'};
const coordinator={id:'coordinator',role:'COORDINATOR'};
test('admin can view any athlete and dashboard',()=>{
 assert.equal(canAccessAthlete(admin,[]),true);
 assert.equal(canAccessDashboard(admin),true);
});
test('coach can view assigned athlete only',()=>{
 assert.equal(canAccessAthlete(assigned,['coach-1']),true);
 assert.equal(canAccessAthlete(other,['coach-1']),false);
 assert.equal(canAccessDashboard(assigned),true);
});
test('guardian has no sports management access',()=>{
 assert.equal(canAccessAthlete(guardian,['coach-1']),false);
 assert.equal(canAccessDashboard(guardian),false);
});
test('coordinator has full sports management access',()=>{
 assert.equal(canAccessAthlete(coordinator,[]),true);
 assert.equal(canAccessDashboard(coordinator),true);
 assert.equal(canSeeAthleteDraft(coordinator,'coach-1',[]),true);
});
test('coach sees own drafts but not another coach drafts',()=>{
 assert.equal(canSeeAthleteDraft(assigned,'coach-1',['coach-1']),true);
 assert.equal(canSeeAthleteDraft(assigned,'coach-2',['coach-1']),false);
 assert.equal(canSeeAthleteDraft(other,'coach-2',['coach-1']),false);
 assert.equal(canSeeAthleteDraft(admin,'coach-1',[]),true);
});
