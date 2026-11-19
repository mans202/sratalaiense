import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationGroups,evaluationCriteria,legacyCombinedMotorCriterion} from '../lib/evaluation-criteria';
test('player evaluation matches five groups and 25 current criteria',()=>{
 assert.equal(evaluationGroups.length,5);
 assert.deepEqual(evaluationGroups.map(g=>g.criteria.length),[4,6,5,5,5]);
 assert.equal(evaluationCriteria.length,25);
 assert.equal(new Set(evaluationCriteria).size,25);
});
test('motor criteria are separated while the historical label remains available',()=>{
 assert.ok(evaluationCriteria.includes('Velocidade de deslocamento'));
 assert.ok(evaluationCriteria.includes('Coordenação de movimentos'));
 assert.equal((evaluationCriteria as readonly string[]).includes(legacyCombinedMotorCriterion),false);
});
test('all evaluation criteria are named and readable',()=>{
 for(const criterion of evaluationCriteria)assert.ok(criterion.trim().length>3);
});
