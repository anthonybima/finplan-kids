import test from 'node:test';
import assert from 'node:assert/strict';
import { gainOf, gainPct, investLeft, mixOf, mixTip, portfolioValue, putIn, takeOut, updateValue } from '../src/lib/portfolio';
import { jarStates } from '../src/lib/jars';
import { newKid } from '../src/lib/kid';
import type { Holding, Kid } from '../src/lib/types';

const D = '2026-12-10', M = '2026-12';
const h = (o: Partial<Holding> = {}): Holding => ({ id: 'h1', name: 'Index fund', kind: 'stocks', invested: 0, value: 0, updated: D, note: '', ...o });
const kid = (hs: Holding[] = [h()]): Kid => ({ ...newKid(), allowance: 100000, holdings: hs }); // invest jar budget = 10.000
const ok = (r: ReturnType<typeof putIn>) => { assert.ok(r.ok); return (r as { ok: true; kid: Kid }).kid; };

test('put in moves money out of the Invest jar into the holding', () => {
  assert.equal(investLeft(kid(), D), 10000);
  const k = ok(putIn(kid(), 'h1', 4000, D, 't1', 'x'));
  assert.equal(k.holdings[0].invested, 4000); assert.equal(k.holdings[0].value, 4000);
  assert.deepEqual([k.txns[0].type, k.txns[0].jar, k.txns[0].cat, k.txns[0].amount], ['out', 'invest', 'invest', 4000]);
  assert.equal(investLeft(k, D), 6000);
});
test('cannot put in more than the Invest jar holds, nor 0, nor into a missing holding', () => {
  assert.deepEqual(putIn(kid(), 'h1', 10001, D, 't', ''), { ok: false, error: 'jar' });
  assert.equal(putIn(kid(), 'h1', 10000, D, 't', '').ok, true);
  const k = ok(putIn(kid(), 'h1', 10000, D, 't', ''));
  assert.deepEqual(putIn(k, 'h1', 1, D, 't2', ''), { ok: false, error: 'jar' });
  assert.deepEqual(putIn(kid(), 'h1', 0, D, 't', ''), { ok: false, error: 'amount' });
  assert.deepEqual(putIn(kid(), 'nope', 5, D, 't', ''), { ok: false, error: 'missing' });
});
test('take out returns value to the Save jar; guard stops over-selling; cost basis shrinks in proportion', () => {
  const start = kid([h({ invested: 10000, value: 20000 })]), saveBefore = jarStates(start, M).find((j) => j.jar === 'save')!.left;
  const k = ok(takeOut(start, 'h1', 5000, D, 't', 'x'));
  assert.equal(k.holdings[0].value, 15000); assert.equal(k.holdings[0].invested, 7500);
  assert.equal(jarStates(k, M).find((j) => j.jar === 'save')!.left, saveBefore + 5000);
  assert.equal(jarStates(k, M).find((j) => j.jar === 'spend')!.left, jarStates(start, M).find((j) => j.jar === 'spend')!.left); // not shared out by the split
  assert.deepEqual(takeOut(start, 'h1', 20001, D, 't', ''), { ok: false, error: 'holding' });
  assert.equal(takeOut(start, 'h1', 20000, D, 't', '').ok, true);
});
test('update value, gain and %', () => {
  const k = updateValue(kid([h({ invested: 10000, value: 10000 })]), 'h1', 12500, D);
  assert.equal(gainOf(k.holdings[0]), 2500); assert.equal(gainPct(k.holdings[0]), 25);
  assert.equal(gainPct(h()), 0); assert.equal(gainOf({ invested: 100, value: 60 }), -40);
});
test('mix is by value and sums to 100; empty portfolio is all zero', () => {
  const hs = [h({ id: 'a', kind: 'cash', value: 500 }), h({ id: 'b', kind: 'bonds', value: 300 }), h({ id: 'c', kind: 'stocks', value: 200 })];
  assert.deepEqual(mixOf(hs), { cash: 50, bonds: 30, stocks: 20 }); assert.equal(portfolioValue(hs), 1000);
  assert.deepEqual(mixOf([]), { cash: 0, bonds: 0, stocks: 0 });
});
test('mix tip points at the biggest gap', () => {
  const rec = { cash: 30, bonds: 40, stocks: 30 };
  assert.equal(mixTip({ cash: 30, bonds: 40, stocks: 30 }, rec, false).key, 'pf.tip.ok');
  assert.equal(mixTip({ cash: 50, bonds: 20, stocks: 30 }, rec, false).key, 'pf.tip.more.bonds');
  assert.equal(mixTip({ cash: 30, bonds: 40, stocks: 30 }, rec, true).key, 'pf.tip.start');
  assert.equal(mixTip({ cash: 38, bonds: 40, stocks: 22 }, { cash: 30, bonds: 40, stocks: 30 }, false).key, 'pf.tip.more.stocks');
});
