import assert from 'node:assert/strict';
import test from 'node:test';
import {parseEvaluationPosition,serializeEvaluationPosition,formatEvaluationPositions,evaluationFieldFormatLabel,isValidEvaluationPosition} from '../lib/evaluation-position';

test('reads legacy single-position evaluations without changing their meaning',()=>{
 const parsed=parseEvaluationPosition('Médio centro');
 assert.deepEqual(parsed,{positions:['Médio centro'],fieldFormat:'FUTEBOL_11'});
 assert.equal(formatEvaluationPositions('Médio centro'),'Médio centro');
});

test('round-trips multiple positions and all football field formats',()=>{
 for(const fieldFormat of ['FUTEBOL_11','FUTEBOL_7','FUTEBOL_5'] as const){
  const stored=serializeEvaluationPosition({positions:['Guarda-redes','Defesa central','Médio centro'],fieldFormat});
  assert.ok(stored);
  assert.deepEqual(parseEvaluationPosition(stored),{positions:['Guarda-redes','Defesa central','Médio centro'],fieldFormat});
  assert.equal(evaluationFieldFormatLabel(stored),fieldFormat==='FUTEBOL_5'?'Futebol 5':fieldFormat==='FUTEBOL_7'?'Futebol 7':'Futebol 11');
 }
});

test('deduplicates positions and rejects unknown positions and field formats',()=>{
 const stored=serializeEvaluationPosition({positions:['Médio centro','Médio centro'],fieldFormat:'FUTEBOL_7'});
 assert.deepEqual(parseEvaluationPosition(stored).positions,['Médio centro']);
 assert.throws(()=>serializeEvaluationPosition({positions:['Posição inventada'],fieldFormat:'FUTEBOL_11'}));
 assert.throws(()=>serializeEvaluationPosition({positions:[],fieldFormat:'FUTEBOL_9'}));
});

test('validates both legacy and versioned position values',()=>{
 assert.equal(isValidEvaluationPosition('Avançado'),true);
 assert.equal(isValidEvaluationPosition('Desconhecido'),false);
 assert.equal(isValidEvaluationPosition(serializeEvaluationPosition({positions:['Extremo esquerdo'],fieldFormat:'FUTEBOL_5'})),true);
 assert.equal(isValidEvaluationPosition(''),true);
});
