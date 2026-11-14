import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationCriteria,legacyCombinedMotorCriterion} from '../lib/evaluation-criteria';
import {validateDraftScores,validateEvaluationScores} from '../lib/evaluation-validation';
test('empty and incomplete drafts can be saved',()=>{
 assert.equal(validateDraftScores([]),true);
 assert.equal(validateDraftScores([{criterion:evaluationCriteria[0],score:4}]),true);
 assert.equal(validateEvaluationScores([{criterion:evaluationCriteria[0],score:4}]),false);
});
test('historical combined motor score can be retained alongside new draft criteria',()=>{
 assert.equal(validateDraftScores([{criterion:legacyCombinedMotorCriterion,score:3},{criterion:evaluationCriteria[0],score:4}]),true);
});
test('duplicate and invalid draft scores are rejected',()=>{
 const criterion=evaluationCriteria[0];
 assert.equal(validateDraftScores([{criterion,score:4},{criterion,score:3}]),false);
 assert.equal(validateDraftScores([{criterion,score:0}]),false);
});
