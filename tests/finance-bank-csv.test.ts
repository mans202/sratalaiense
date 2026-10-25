import test from 'node:test';
import assert from 'node:assert/strict';
import { previewBankStatementCsv } from '../lib/finance-bank-csv';

test('preview parses semicolon bank statements without changing payments', () => {
  const preview = previewBankStatementCsv('data;referencia;valor\n2026-10-25;PT5000123456;25,50');
  assert.deepEqual(preview, { rows: [{ date: '2026-10-25', reference: 'PT5000123456', amountCents: 2550 }], rejected: 0 });
});
test('invalid and spreadsheet-formula references are rejected', () => {
  const preview = previewBankStatementCsv('data;referencia;valor\n2026-10-25;=HYPERLINK();25,50\n2026-10-25;PT5000123456;-10');
  assert.equal(preview.rows.length, 0);
  assert.equal(preview.rejected, 2);
});
test('rejects oversize input and missing headers', () => {
  assert.throws(() => previewBankStatementCsv('a'.repeat(512001)), /CSV_TOO_LARGE/);
  assert.throws(() => previewBankStatementCsv('date;reference;amount\n2026-10-25;PT5000123456;25'), /INVALID_CSV_HEADER/);
});
