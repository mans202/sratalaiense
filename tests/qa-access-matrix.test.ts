import test from 'node:test';
import assert from 'node:assert/strict';
import { canManageTeam } from '../lib/training-policy';

const assigned=['coach-a'];
const cases=[
 {role:'ADMIN',id:'admin',expected:true},
 {role:'COORDINATOR',id:'coordinator',expected:true},
 {role:'COACH',id:'coach-a',expected:true},
 {role:'COACH',id:'coach-b',expected:false},
 {role:'GUARDIAN',id:'guardian',expected:false},
] as const;
for(const c of cases){
 test(`role ${c.role} (${c.id}) training management: ${c.expected?'allowed':'denied'}`,()=>{
  assert.equal(canManageTeam(c.role,c.id,assigned),c.expected);
 });
}
test('unauthenticated and unknown roles cannot manage teams',()=>{
 assert.equal(canManageTeam('','',assigned),false);
 assert.equal(canManageTeam('UNKNOWN','coach-a',assigned),false);
});
