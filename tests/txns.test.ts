import test from 'node:test';
import assert from 'node:assert/strict';
import { NO_FILTER, filterTxns, groupByMonth, isFiltered, monthsOf } from '../src/lib/txns';
import type { Txn } from '../src/lib/types';

const tx = (id: string, date: string, amount: number, type: 'in' | 'out', jar: Txn['jar'], cat: Txn['cat'], note = ''): Txn => ({ id, date, amount, type, jar, cat, note });
const all = [
  tx('1', '2026-11-05', 20000, 'out', 'spend', 'snacks', 'Bakso'), tx('2', '2026-12-01', 100000, 'in', 'spend', 'allowance'),
  tx('3', '2026-12-09', 15000, 'out', 'spend', 'toys', 'Lego'), tx('4', '2026-12-09', 5000, 'out', 'share', 'gifts', 'For mom'), tx('5', '2026-12-20', 30000, 'in', 'spend', 'chores', 'Washed car'),
];
const f = (p: Partial<typeof NO_FILTER>) => ({ ...NO_FILTER, ...p });
const ids = (l: Txn[]) => l.map((x) => x.id).join();

test('no filter: everything, newest first (ties keep list order)', () => assert.equal(ids(filterTxns(all, NO_FILTER)), '5,3,4,2,1'));
test('filters: month, in/out, jar, category combine', () => {
  assert.equal(ids(filterTxns(all, f({ month: '2026-12' }))), '5,3,4,2');
  assert.equal(ids(filterTxns(all, f({ type: 'in' }))), '5,2');
  assert.equal(ids(filterTxns(all, f({ jar: 'share' }))), '4');
  assert.equal(ids(filterTxns(all, f({ cat: 'toys', month: '2026-12', type: 'out', jar: 'spend' }))), '3');
  assert.equal(ids(filterTxns(all, f({ month: '2026-11', type: 'in' }))), '');
});
test('search matches note, translated category and amount, case-insensitively', () => {
  assert.equal(ids(filterTxns(all, f({ q: 'lego' }))), '3');
  assert.equal(ids(filterTxns(all, f({ q: 'JAJAN' }), (c) => (c === 'snacks' ? 'Jajanan' : c))), '1');
  assert.equal(ids(filterTxns(all, f({ q: '30000' }))), '5');
  assert.equal(ids(filterTxns(all, f({ q: '  ' }))), '5,3,4,2,1');
});
test('month groups carry in / out / net totals', () => {
  const g = groupByMonth(filterTxns(all, NO_FILTER));
  assert.deepEqual(g.map((x) => x.month), ['2026-12', '2026-11']);
  assert.deepEqual([g[0].in, g[0].out, g[0].net], [130000, 20000, 110000]);
  assert.deepEqual([g[1].in, g[1].out, g[1].net], [0, 20000, -20000]);
  assert.deepEqual(groupByMonth([]), []);
});
test('months list and isFiltered', () => {
  assert.deepEqual(monthsOf(all), ['2026-12', '2026-11']);
  assert.equal(isFiltered(NO_FILTER), false); assert.equal(isFiltered(f({ q: 'a' })), true); assert.equal(isFiltered(f({ jar: 'save' })), true);
});
