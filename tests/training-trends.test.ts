import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyAttendance,technicalIndicators} from '../lib/training-trends';
test('monthly attendance ignores planned and unrecorded sessions',()=>{
 const result=monthlyAttendance([{month:'2026-09',status:'COMPLETED',participation:'PRESENT'},{month:'2026-09',status:'COMPLETED',participation:'UNJUSTIFIED_ABSENCE'},{month:'2026-09',status:'COMPLETED',participation:'UNRECORDED'},{month:'2026-09',status:'PLANNED',participation:'PRESENT'},{month:'2026-10',status:'COMPLETED',participation:'CONDITIONED'}]);
 assert.deepEqual(result,[{month:'2026-09',recorded:2,attended:1,rate:50},{month:'2026-10',recorded:1,attended:1,rate:100}]);
});
test('technical indicators average published scores by criterion',()=>{
 assert.deepEqual(technicalIndicators([{scores:[{criterion:'Passe',score:3},{criterion:'Remate',score:4}]},{scores:[{criterion:'Passe',score:5}]}]),[{criterion:'Passe',average:4,count:2},{criterion:'Remate',average:4,count:1}]);
});
test('empty input has no invented rates or scores',()=>{
 assert.deepEqual(monthlyAttendance([]),[]);assert.deepEqual(technicalIndicators([]),[]);
});

test('unknown attendance states never affect the denominator',()=>{
 assert.deepEqual(monthlyAttendance([{month:'2026-10',status:'COMPLETED',participation:'UNKNOWN'},{month:'2026-10',status:'COMPLETED',participation:'PRESENT'}]),[{month:'2026-10',recorded:1,attended:1,rate:100}]);
});
