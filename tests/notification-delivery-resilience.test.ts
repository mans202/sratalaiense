import assert from 'node:assert/strict';
import test from 'node:test';
import {runBestEffortSideEffect} from '../lib/notification-delivery-resilience';

test('post-commit notification failure does not reject the saved operation',async()=>{
 let persisted=false;
 persisted=true;
 const result=await runBestEffortSideEffect('test notification',async()=>{
  throw new Error('mail queue unavailable');
 });
 assert.equal(persisted,true);
 assert.equal(result,undefined);
});

test('successful notification side effect keeps its result',async()=>{
 const result=await runBestEffortSideEffect('test notification',async()=>['delivery-1']);
 assert.deepEqual(result,['delivery-1']);
});
