import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationGroups,evaluationCriteria} from '../lib/evaluation-criteria';
test('player evaluation matches five groups and 24 criteria in PDF',()=>{
 assert.equal(evaluationGroups.length,5);
 assert.deepEqual(evaluationGroups.map(g=>g.criteria.length),[4,6,5,4,5]);
 assert.equal(evaluationCriteria.length,24);
 assert.equal(new Set(evaluationCriteria).size,24);
});
test('all PDF evaluation criteria are named and readable',()=>{
 for(const criterion of evaluationCriteria)assert.ok(criterion.trim().length>3);
});
