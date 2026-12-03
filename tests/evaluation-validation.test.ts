import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationCriteria,legacyCombinedMotorCriterion,legacyMotorCriteria} from '../lib/evaluation-criteria';
import {validateEvaluationScores,parseEvaluationBirthDate,validateEvaluationNotes} from '../lib/evaluation-validation';
const valid=evaluationCriteria.map(criterion=>({criterion,score:3}));
test('accepts exactly the 26 unique current criteria',()=>{assert.equal(validateEvaluationScores(valid),true);assert.equal(valid.length,26)});
test('rejects duplicate, missing and unknown criteria',()=>{assert.equal(validateEvaluationScores([...valid.slice(0,24),valid[0]]),false);assert.equal(validateEvaluationScores(valid.slice(1)),false);assert.equal(validateEvaluationScores([...valid.slice(0,24),{criterion:'Inventado',score:3}]),false)});
test('rejects out of range and fractional scores',()=>{assert.equal(validateEvaluationScores([{criterion:valid[0].criterion,score:0},...valid.slice(1)]),false);assert.equal(validateEvaluationScores([{criterion:valid[0].criterion,score:5.5},...valid.slice(1)]),false)});
test('preserves the historical combined motor score without splitting it',()=>{
 const legacy: {criterion:string;score:number}[]=evaluationCriteria.filter(c=>!['Velocidade','Deslocamento','Coordenação motora'].includes(c)).map(criterion=>({criterion,score:4}));
 legacy.push({criterion:legacyCombinedMotorCriterion,score:3});
 assert.equal(validateEvaluationScores(legacy),true);
});
test('preserves the two historical independent motor labels when editing old evaluations',()=>{
 const legacy: {criterion:string;score:number}[]=evaluationCriteria.filter(c=>!['Velocidade','Deslocamento','Coordenação motora'].includes(c)).map(criterion=>({criterion,score:4}));
 legacy.push(...legacyMotorCriteria.map(criterion=>({criterion,score:3})));
 assert.equal(validateEvaluationScores(legacy),true);
});
test('validates birth dates and rejects impossible and future dates',()=>{assert.equal(parseEvaluationBirthDate(''),null);assert.equal(parseEvaluationBirthDate('2024-02-29') instanceof Date,true);assert.equal(parseEvaluationBirthDate('2025-02-29'),undefined);assert.equal(parseEvaluationBirthDate('2099-01-01'),undefined)});
test('validates notes, legacy positions, multiple positions and field length',()=>{const b={observation:'',strengths:'',improvements:'',technicalDirector:'',position:''};assert.equal(validateEvaluationNotes(b),true);assert.equal(validateEvaluationNotes({...b,position:'Médio centro'}),true);assert.equal(validateEvaluationNotes({...b,position:JSON.stringify({version:1,positions:['Médio centro','Extremo esquerdo'],fieldFormat:'FUTEBOL_7'})}),true);assert.equal(validateEvaluationNotes({...b,position:'Desconhecido'}),false);assert.equal(validateEvaluationNotes({...b,position:JSON.stringify({version:1,positions:['Inventada'],fieldFormat:'FUTEBOL_11'})}),false);assert.equal(validateEvaluationNotes({...b,observation:'x'.repeat(3001)}),false)});
