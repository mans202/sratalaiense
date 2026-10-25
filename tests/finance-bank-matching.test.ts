import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestBankMatches } from '../lib/finance-bank-matching';
import { previewBankStatementCsv } from '../lib/finance-bank-csv';

const pending = [
  { id: 'payment-a', amountCents: 2550, reference: 'PT5000123456', athlete: 'Atleta A', description: 'Outubro' },
  { id: 'payment-b', amountCents: 2550, reference: null, athlete: 'Atleta B', description: 'Outubro' },
  { id: 'payment-c', amountCents: 1000, reference: null, athlete: 'Atleta C', description: 'Novembro' },
];
test('matches exact references before amount-only candidates', () => {
  assert.deepEqual(suggestBankMatches({ date: '2026-10-25', reference: 'pt5000123456', amountCents: 2550 }, pending).map(p => p.paymentId), ['payment-a']);
});
test('amount-only candidates require manual review and do not match mismatched references', () => {
  const matches = suggestBankMatches({ date: '2026-10-25', reference: 'PT5000000000', amountCents: 2550 }, pending);
  assert.deepEqual(matches.map(p => p.paymentId), ['payment-b']);
  assert.equal(matches[0].confidence, 'amount');
});
test('repeated bank rows are flagged and never suggested for confirmation', () => {
  const preview = previewBankStatementCsv('data;referencia;valor\n2026-10-25;PT5000123456;25,50\n2026-10-25;PT5000123456;25,50');
  assert.equal(preview.rows[1].duplicate, true);
  assert.deepEqual(suggestBankMatches(preview.rows[1], pending), []);
});
