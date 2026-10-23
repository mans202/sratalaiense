import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {encryptReceipt,decryptReceipt} from '../lib/receipt-crypto';
import {monthlyCharge} from '../lib/payment-billing';
test('encrypted receipts roundtrip and detect tampering',()=>{
 const original=process.env.PAYMENT_RECEIPT_KEY;
 try{
  process.env.PAYMENT_RECEIPT_KEY=randomBytes(32).toString('base64');
  const input=new TextEncoder().encode('%PDF-1.7\n%%EOF');
  const encrypted=encryptReceipt(input);
  assert.notDeepEqual(encrypted,Buffer.from(input));
  assert.deepEqual(decryptReceipt(encrypted),Buffer.from(input));
  encrypted[encrypted.length-1]^=1;
  assert.throws(()=>decryptReceipt(encrypted));
  assert.throws(()=>decryptReceipt(input));
 }finally{if(original===undefined)delete process.env.PAYMENT_RECEIPT_KEY;else process.env.PAYMENT_RECEIPT_KEY=original}
});
test('encryption fails closed without key',()=>{
 const original=process.env.PAYMENT_RECEIPT_KEY;
 try{delete process.env.PAYMENT_RECEIPT_KEY;assert.throws(()=>encryptReceipt(new Uint8Array([1])))}finally{if(original!==undefined)process.env.PAYMENT_RECEIPT_KEY=original}
});
test('monthly billing discounts, exemptions and calendar dates',()=>{
 assert.deepEqual(monthlyCharge({monthlyAmountCents:3000,siblingDiscountPercent:10,isExempt:false,dueDay:8,period:'2026-11'}),{amountCents:2700,dueDate:new Date('2026-11-08T12:00:00.000Z'),status:'PENDING'});
 assert.equal(monthlyCharge({monthlyAmountCents:3000,siblingDiscountPercent:0,isExempt:true,dueDay:8,period:'2026-11'})?.amountCents,0);
 assert.equal(monthlyCharge({monthlyAmountCents:3000,siblingDiscountPercent:101,isExempt:false,dueDay:8,period:'2026-11'}),null);
 assert.equal(monthlyCharge({monthlyAmountCents:3000,siblingDiscountPercent:0,isExempt:false,dueDay:31,period:'2026-11'}),null);
});
