import assert from 'node:assert/strict';
import test from 'node:test';
import {canManageTeam,validateAttendance} from '../lib/training-policy';
test('team management restricted to admin coordinator or assigned coach',()=>{
 assert.equal(canManageTeam('ADMIN','a',[]),true);
 assert.equal(canManageTeam('COORDINATOR','c',[]),true);
 assert.equal(canManageTeam('COACH','coach',['coach']),true);
 assert.equal(canManageTeam('COACH','other',['coach']),false);
 assert.equal(canManageTeam('GUARDIAN','guardian',['guardian']),false);
});
const base={participation:'PRESENT',minutes:60,volumeValue:60,durationMinutes:90,volumeUnit:'min'};
test('present and conditioned athletes may register actual minutes',()=>{
 assert.equal(validateAttendance(base),null);
 assert.equal(validateAttendance({...base,participation:'CONDITIONED',minutes:30,volumeValue:30}),null);
});
test('absence and injury must not register training volume',()=>{
 for(const state of ['JUSTIFIED_ABSENCE','UNJUSTIFIED_ABSENCE','INJURED','EXCUSED','SUSPENDED','UNRECORDED']){
  assert.equal(validateAttendance({...base,participation:state}), 'Volume ou minutos inválidos');
  assert.equal(validateAttendance({...base,participation:state,minutes:0,volumeValue:0}),null);
 }
});
test('invalid state and impossible training volume are rejected',()=>{
 assert.equal(validateAttendance({...base,participation:'UNKNOWN'}),'Estado de participação inválido');
 assert.equal(validateAttendance({...base,minutes:91}),'Volume ou minutos inválidos');
 assert.equal(validateAttendance({...base,minutes:-1}),'Volume ou minutos inválidos');
 assert.equal(validateAttendance({...base,minutes:20.5}),'Volume ou minutos inválidos');
 assert.equal(validateAttendance({...base,volumeValue:91}),'Volume em minutos superior à duração prevista');
 assert.equal(validateAttendance({...base,volumeValue:Number.NaN}),'Volume ou minutos inválidos');
});
test('non-minute volume may exceed duration but stays bounded',()=>{
 assert.equal(validateAttendance({...base,volumeUnit:'repetições',volumeValue:120}),null);
 assert.equal(validateAttendance({...base,volumeUnit:'repetições',volumeValue:100001}),'Volume ou minutos inválidos');
});
