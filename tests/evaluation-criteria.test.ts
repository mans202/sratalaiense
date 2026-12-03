import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationGroups,evaluationCriteria,legacyCombinedMotorCriterion,legacyMotorCriteria} from '../lib/evaluation-criteria';
test('player evaluation matches five groups and 26 current criteria',()=>{
 assert.equal(evaluationGroups.length,5);
 assert.deepEqual(evaluationGroups.map(g=>g.criteria.length),[4,6,5,6,5]);
 assert.equal(evaluationCriteria.length,26);
 assert.equal(new Set(evaluationCriteria).size,26);
});
test('motor dimensions are independent and historical labels remain available',()=>{
 assert.ok(evaluationCriteria.includes('Velocidade'));
 assert.ok(evaluationCriteria.includes('Deslocamento'));
 assert.ok(evaluationCriteria.includes('Coordenação motora'));
 assert.deepEqual(legacyMotorCriteria,['Velocidade de deslocamento','Coordenação de movimentos']);
 assert.equal((evaluationCriteria as readonly string[]).includes(legacyCombinedMotorCriterion),false);
});
test('all evaluation criteria are named and readable',()=>{
 for(const criterion of evaluationCriteria)assert.ok(criterion.trim().length>3);
});
