import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMatch,parseMatchPlayer} from '../lib/match-validation';
const base={teamId:'team-1',opponent:'Adversário',kickoff:'2026-11-01T15:00:00.000Z',status:'SCHEDULED'};
test('jogo agendado sem resultado',()=>{const m=parseMatch(base);assert.equal(m.status,'SCHEDULED');assert.equal(m.goalsFor,null)});
test('jogo terminado exige ambos resultados',()=>assert.throws(()=>parseMatch({...base,status:'COMPLETED',goalsFor:2})));
test('jogo terminado aceita resultado',()=>assert.equal(parseMatch({...base,status:'COMPLETED',goalsFor:2,goalsAgainst:1}).goalsFor,2));
test('jogo não terminado rejeita resultado',()=>assert.throws(()=>parseMatch({...base,goalsFor:1,goalsAgainst:0})));
test('nota entre zero e dez',()=>{assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:true,played:true,rating:11}));assert.equal(parseMatchPlayer({athleteId:'a',calledUp:true,played:true,rating:8.5}).rating,8.5)});
test('não participante não pode marcar golos',()=>assert.throws(()=>parseMatchPlayer({athleteId:'a',played:false,goals:1})));
test('atleta participante tem de ser convocado',()=>assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:false,played:true})));

test('jornada estruturada exige competição associada',()=>assert.throws(()=>parseMatch({...base,roundId:'round-1'}),/competição/));
test('titular tem de estar marcado como participante',()=>assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:true,played:false,starter:true}),/titular/));
test('jogo mantém compatibilidade com competição e local em texto livre',()=>{const m=parseMatch({...base,competition:'Liga',round:'Jornada 2',venue:'Campo Municipal'});assert.equal(m.competition,'Liga');assert.equal(m.venue,'Campo Municipal');});
