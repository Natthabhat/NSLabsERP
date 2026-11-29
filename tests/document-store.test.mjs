import test from 'node:test';
import assert from 'node:assert/strict';
import { nextNumberFrom, documentId } from '../lib/document-store.mjs';

test('next document number continues the day\'s series per type', () => {
  assert.equal(nextNumberFrom('quotation', '2026-11-29', []), 'QT20261129-001');
  assert.equal(nextNumberFrom('quotation', '2026-11-29', ['QT20261129-001', 'QT20261129-002', 'QT20261128-009', 'custom']), 'QT20261129-003');
  assert.equal(nextNumberFrom('receipt', '2026-11-29', ['NS20261129-010']), 'NS20261129-011');
  assert.throws(() => nextNumberFrom('invoice', '2026-11-29', []));
  assert.throws(() => nextNumberFrom('receipt', '29/11/2026', []));
});

test('document IDs must be UUIDs', () => {
  assert.equal(documentId('3a52596a-b6bc-49d2-93df-527128bf0e73'), '3a52596a-b6bc-49d2-93df-527128bf0e73');
  for (const bad of ['', '../x', '1', null]) assert.throws(() => documentId(bad), /not found/);
});
