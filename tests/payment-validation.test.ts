import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePortugueseIban,parseEuroCents,parsePaymentDueDate,paymentDueSoon,isSupportedReceipt} from '../lib/payment-validation';
test('Portuguese IBAN checksum and format',()=>{
 assert.equal(normalizePortugueseIban('PT50 0002 0123 1234 5678 9015 4'),'PT50000201231234567890154');
 assert.equal(normalizePortugueseIban('PT50000201231234567890155'),null);
 assert.equal(normalizePortugueseIban('ES9121000418450200051332'),null);
});
test('exact euro cent conversion',()=>{
 assert.equal(parseEuroCents('30,50'),3050);
 assert.equal(parseEuroCents('0.01'),1);
 assert.equal(parseEuroCents('30'),3000);
 for(const value of ['-1','1.234','NaN','1e3','1,2,3',''])assert.equal(parseEuroCents(value),null);
});
test('strict payment calendar date',()=>{
 assert.equal(parsePaymentDueDate('2026-02-29'),null);
 assert.equal(parsePaymentDueDate('2028-02-29')?.toISOString(),'2028-02-29T12:00:00.000Z');
 assert.equal(parsePaymentDueDate('2026-13-01'),null);
});
test('due alerts are based on calendar days',()=>{
 const now=new Date('2026-10-23T23:58:00Z');
 assert.equal(paymentDueSoon(new Date('2026-10-28T12:00:00Z'),now,5),true);
 assert.equal(paymentDueSoon(new Date('2026-10-29T12:00:00Z'),now,5),false);
 assert.equal(paymentDueSoon(new Date('2026-10-20T12:00:00Z'),now,5),true);
});
test('receipt file signatures',()=>{
 assert.equal(isSupportedReceipt(new Uint8Array([137,80,78,71,13,10,26,10,1])),'image/png');
 assert.equal(isSupportedReceipt(new Uint8Array([255,216,255,1,2,3,255,217])),'image/jpeg');
 assert.equal(isSupportedReceipt(new TextEncoder().encode('%PDF-1.7\n1 0 obj\n%%EOF')),'application/pdf');
 assert.equal(isSupportedReceipt(new Uint8Array([255,216,255,1,2,3,4,5])),null);
 assert.equal(isSupportedReceipt(new TextEncoder().encode('not an image')),null);
});
