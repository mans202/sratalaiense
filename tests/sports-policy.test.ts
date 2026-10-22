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
test('guardians and coordinators have no sports management access',()=>{
 for(const actor of [guardian,coordinator]){
  assert.equal(canAccessAthlete(actor,['coach-1']),false);
  assert.equal(canAccessDashboard(actor),false);
 }
});
test('coach sees own drafts but not another coach drafts',()=>{
 assert.equal(canSeeAthleteDraft(assigned,'coach-1',['coach-1']),true);
 assert.equal(canSeeAthleteDraft(assigned,'coach-2',['coach-1']),false);
 assert.equal(canSeeAthleteDraft(other,'coach-2',['coach-1']),false);
 assert.equal(canSeeAthleteDraft(admin,'coach-1',[]),true);
});
