import test from 'node:test';
import assert from 'node:assert/strict';
import {canManageFinance,canViewAthleteFinance,validAmountCents,paymentWithinBalance} from '../lib/finance-policy';
test('only administrators and coordinators manage finance',()=>{
 for(const role of ['ADMIN','COORDINATOR'])assert.equal(canManageFinance(role),true);
 for(const role of ['COACH','GUARDIAN','UNKNOWN'])assert.equal(canManageFinance(role),false);
});
test('guardians only view linked athlete finance',()=>{
 assert.equal(canViewAthleteFinance('GUARDIAN',['a1'],'a1'),true);
 assert.equal(canViewAthleteFinance('GUARDIAN',['a1'],'a2'),false);
 assert.equal(canViewAthleteFinance('COACH',['a1'],'a1'),false);
 assert.equal(canViewAthleteFinance('ADMIN',[],'a2'),true);
});
test('amounts must be positive integer cents',()=>{
 for(const n of [0,-1,1.5,NaN,Infinity,100000001,'100'])assert.equal(validAmountCents(n),false);
 assert.equal(validAmountCents(1250),true);
});
test('payments cannot exceed remaining balance',()=>{
 assert.equal(paymentWithinBalance(500,1000,500),true);
 assert.equal(paymentWithinBalance(501,1000,500),false);
 assert.equal(paymentWithinBalance(100,1000,1000),false);
});
