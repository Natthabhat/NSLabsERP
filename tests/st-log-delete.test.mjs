import test from 'node:test';
import assert from 'node:assert/strict';
import { unitsToBlock, deleteStLogRow } from '../lib/st-log-delete.mjs';
import { planStLogRows } from '../lib/st-log-auto.mjs';

const line = (orderId, day, units = 1) => ({ platform: 'Etsy', orderId, lineKey: 'L' + orderId, day, code: 'ST006', units, status: 'Complete', buyerThb: 150000, afterFeesThb: 120000 });
const row = (id, sale_date) => ({ id, product_code: 'ST006', platform: 'Etsy', sale_date });
const without = (data, id) => ({ ...data, rows: data.rows.filter(r => r.id !== id) });
const block = (units, id) => units.map(({ line, unit }) => ({ platform: line.platform, order_id: line.orderId, line_key: line.lineKey, unit, log_id: id }));

test('a deleted hand-entered row is not added again, and units that were already missing still are', () => {
  const data = { rows: [row(1, '2026-04-01')], lines: [line('A', '2026-04-01', 2)] };
  const planned = planStLogRows(data, [], '2026-01-01').length;
  const blocked = block(unitsToBlock(data, [], 1), 1);
  assert.equal(blocked.length, 1);
  assert.equal(planStLogRows(without(data, 1), blocked, '2026-01-01').length, planned);
});
test('another row moving to the deleted row\'s order does not cause a duplicate', () => {
  const data = { rows: [row(1, '2026-04-01'), row(2, '2026-04-02')], lines: [line('A', '2026-04-02'), line('B', '2026-04-04')] };
  assert.deepEqual(planStLogRows(data, [], '2026-01-01'), []);
  const blocked = block(unitsToBlock(data, [], 1), 1);
  assert.deepEqual(planStLogRows(without(data, 1), blocked, '2026-01-01'), []);
});
test('an automatic row is already recorded, and an unmatched row has nothing to block', () => {
  const auto = [{ platform: 'Etsy', order_id: 'A', line_key: 'LA', unit: 1, log_id: 1 }];
  const data = { rows: [row(1, '2026-04-01'), row(2, '2025-01-01')], lines: [line('A', '2026-04-01')] };
  assert.deepEqual(unitsToBlock(data, auto, 1), []);
  assert.deepEqual(unitsToBlock(data, auto, 2), []);
  assert.deepEqual(planStLogRows(without(data, 1), auto, '2026-01-01'), []);
});
test('only ST Log entries can be deleted and the request must be complete', async () => {
  const pool = { query: async () => ({ rows: [] }), connect: () => assert.fail('must not connect') };
  const request = { tab: 94512498, row: 1, token: 'x', operationId: '12345678-1234-1234-1234-123456789012' };
  await assert.rejects(deleteStLogRow(pool, 'a', request), /Only ST Log/);
  for (const bad of [{ row: 0 }, { row: '1' }, { token: undefined }, { operationId: 'x' }]) await assert.rejects(deleteStLogRow(pool, 'a', { ...request, tab: 1270018478, ...bad }), /Invalid delete/);
});
