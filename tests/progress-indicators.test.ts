import assert from 'node:assert/strict';
import test from 'node:test';
import {progressIndicators} from '../lib/progress-indicators';

test('no published scores yields no average',()=>{
 const result=progressIndicators([]);
 assert.equal(result.mean,null);
 assert.equal(result.measuredCriteria,0);
 assert.equal(result.improving,0);
});
test('latest scores determine mean and improvements',()=>{
 const result=progressIndicators([
  {criterion:'Passe',history:[{date:'2026-01-01',score:2},{date:'2026-02-01',score:4}]},
  {criterion:'Remate',history:[{date:'2026-01-01',score:5},{date:'2026-02-01',score:3}]},
 ]);
 assert.equal(result.mean,3.5);
 assert.equal(result.improving,1);
 assert.deepEqual(result.trends.map(x=>x.change),[2,-2]);
});
test('single assessment is not counted as improvement',()=>{
 const result=progressIndicators([{criterion:'Receção',history:[{date:'2026-01-01',score:4}]}]);
 assert.equal(result.trends[0].change,null);
 assert.equal(result.improving,0);
});
