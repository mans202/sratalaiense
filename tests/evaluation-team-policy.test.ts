import assert from 'node:assert/strict';
import test from 'node:test';
import {allowedEvaluationTeams,canCreateEvaluationInTeam} from '../lib/evaluation-team-policy';
const teams=[
 {id:'t1',name:'Infantis',season:'2026/2027',coachIds:['c1']},
 {id:'t2',name:'Iniciados',season:'2025/2026',coachIds:['c2']}
];
test('admin may select any athlete team',()=>{
 assert.equal(allowedEvaluationTeams({id:'admin',role:'ADMIN'},teams).length,2);
 assert.equal(canCreateEvaluationInTeam({id:'admin',role:'ADMIN'},teams[1]),true);
});
test('coordinator may select any athlete team',()=>{
 assert.equal(allowedEvaluationTeams({id:'coord',role:'COORDINATOR'},teams).length,2);
 assert.equal(canCreateEvaluationInTeam({id:'coord',role:'COORDINATOR'},teams[1]),true);
});
test('coach may only select assigned team',()=>{
 assert.deepEqual(allowedEvaluationTeams({id:'c1',role:'COACH'},teams).map(t=>t.id),['t1']);
 assert.equal(canCreateEvaluationInTeam({id:'c1',role:'COACH'},teams[1]),false);
});
test('coach may evaluate a same-club cross-team athlete in the assigned destination team',()=>{
 const assignedDestination={id:'match-team',name:'Infantis',season:'2026/2027',coachIds:['c1']};
 assert.equal(canCreateEvaluationInTeam({id:'c1',role:'COACH'},assignedDestination),true);
});
test('guardian cannot assign evaluation team',()=>{
 assert.equal(allowedEvaluationTeams({id:'g1',role:'GUARDIAN'},teams).length,0);
 assert.equal(canCreateEvaluationInTeam({id:'g1',role:'GUARDIAN'},undefined),false);
});
