import test from 'node:test';
import assert from 'node:assert/strict';
import { detectReceiptMime, receiptExtension, MAX_FINANCE_RECEIPT_BYTES } from '../lib/finance-receipt';

test('private receipt format detection rejects forged content types', () => {
  assert.equal(detectReceiptMime(new TextEncoder().encode('%PDF-1.7\n')), 'application/pdf');
  assert.equal(detectReceiptMime(Uint8Array.from([137,80,78,71,13,10,26,10])), 'image/png');
  assert.equal(detectReceiptMime(Uint8Array.from([255,216,255,224])), 'image/jpeg');
  assert.equal(detectReceiptMime(new TextEncoder().encode('RIFF0000WEBP')), 'image/webp');
  assert.equal(detectReceiptMime(new TextEncoder().encode('<script>alert(1)</script>')), null);
  assert.equal(detectReceiptMime(new Uint8Array()), null);
  assert.equal(receiptExtension('application/pdf'), 'pdf');
  assert.equal(MAX_FINANCE_RECEIPT_BYTES, 5 * 1024 * 1024);
});
