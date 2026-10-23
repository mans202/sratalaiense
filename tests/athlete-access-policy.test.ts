import test from 'node:test';
import assert from 'node:assert/strict';
import {canViewAthlete} from '../lib/athlete-access-policy';

test('ADMIN and COORDINATOR can view athlete',()=>{
 for(const role of ['ADMIN','COORDINATOR'])assert.equal(canViewAthlete(role,'staff',[],[]),true);
});
test('COACH may only view athlete of an assigned team',()=>{
 assert.equal(canViewAthlete('COACH','coach-a',[],['coach-a']),true);
 assert.equal(canViewAthlete('COACH','coach-b',[],['coach-a']),false);
});
test('GUARDIAN may only view linked athlete',()=>{
 assert.equal(canViewAthlete('GUARDIAN','guardian-a',['guardian-a'],[]),true);
 assert.equal(canViewAthlete('GUARDIAN','guardian-b',['guardian-a'],[]),false);
});
test('GUARDIAN cannot inherit coach permissions and COACH cannot inherit guardian permissions',()=>{
 assert.equal(canViewAthlete('GUARDIAN','coach-a',[],['coach-a']),false);
 assert.equal(canViewAthlete('COACH','guardian-a',['guardian-a'],[]),false);
});
test('anonymous and unknown roles denied',()=>{
 assert.equal(canViewAthlete('','',[],[]),false);
 assert.equal(canViewAthlete('UNKNOWN','guardian-a',['guardian-a'],[]),false);
});
