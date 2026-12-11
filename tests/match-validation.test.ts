import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMatch,parseMatchPlayer,maxStartersForGameFormat} from '../lib/match-validation';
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

test('F11, F7 and F5 expose the correct starting-player limits',()=>{
 assert.equal(maxStartersForGameFormat('F11'),11);
 assert.equal(maxStartersForGameFormat('F7'),7);
 assert.equal(maxStartersForGameFormat('F5'),5);
 assert.equal(maxStartersForGameFormat('friendly'),null);
});
test('match duration is configurable and bounded',()=>{
 assert.equal(parseMatch({...base,durationMinutes:70}).durationMinutes,70);
 assert.throws(()=>parseMatch({...base,durationMinutes:0}),/duração/);
 assert.throws(()=>parseMatch({...base,durationMinutes:151}),/duração/);
});
test('player minutes cannot exceed configured match duration',()=>{
 assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:true,played:true,minutes:71},{durationMinutes:70}),/duração do jogo/);
 assert.equal(parseMatchPlayer({athleteId:'a',calledUp:true,played:true,minutes:70},{durationMinutes:70}).minutes,70);
});
test('starter limit is enforced only when a competition format exists',()=>{
 assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:true,played:true,starter:true},{maxStarters:7,currentStarters:7}),/F7/);
 assert.equal(parseMatchPlayer({athleteId:'a',calledUp:true,played:true,starter:true},{maxStarters:null,currentStarters:20}).starter,true);
});
test('own goals are separate from individual goals and only recorded for played athletes',()=>{
 assert.equal(parseMatchPlayer({athleteId:'a',calledUp:true,played:true,goals:1,ownGoals:1}).ownGoals,1);
 assert.throws(()=>parseMatchPlayer({athleteId:'a',calledUp:true,played:false,ownGoals:1}),/não participante/);
 assert.throws(()=>parseMatch({...base,status:'COMPLETED',goalsFor:1,goalsAgainst:0,ownGoalsFor:2}),/golos próprios/);
});

test('golos sofridos do guarda-redes são validados e só existem para atletas que jogaram',()=>{
 const saved=parseMatchPlayer({athleteId:'gk',calledUp:true,played:true,goalsConceded:3});
 assert.equal(saved.goalsConceded,3);
 assert.throws(()=>parseMatchPlayer({athleteId:'gk',calledUp:true,played:false,goalsConceded:1}),/não participante/);
 assert.throws(()=>parseMatchPlayer({athleteId:'gk',calledUp:true,played:true,goalsConceded:100}),/Estatística/);
});
