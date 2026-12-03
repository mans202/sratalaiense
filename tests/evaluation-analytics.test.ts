import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationGroups,legacyCombinedMotorCriterion} from '../lib/evaluation-criteria';
import {evaluationGroupAverages,evaluationGroupChanges} from '../lib/evaluation-analytics';
test('empty scores return five groups without averages',()=>{
 const groups=evaluationGroupAverages([]);
 assert.equal(groups.length,5);
 assert.equal(groups.every(g=>g.average===null&&g.answered===0),true);
});
test('group averages use only answered criteria',()=>{
 const scores=[{criterion:evaluationGroups[0].criteria[0],score:2},{criterion:evaluationGroups[0].criteria[1],score:4}];
 const groups=evaluationGroupAverages(scores);
 assert.equal(groups[0].average,3);
 assert.equal(groups[0].answered,2);
 assert.equal(groups[1].average,null);
});
test('historical combined motor score is not split or recalculated into the new radar criteria',()=>{
 const result=evaluationGroupAverages([{criterion:legacyCombinedMotorCriterion,score:4}]);
 assert.equal(result[3].average,null);
 assert.equal(result[3].answered,0);
 assert.equal(result[3].total,6);
});
test('comparison calculates change and handles missing previous data',()=>{
 const criterion=evaluationGroups[0].criteria[0];
 const result=evaluationGroupChanges([{criterion,score:5}],[{criterion,score:2}]);
 assert.equal(result[0].change,3);
 assert.equal(result[1].change,null);
});
