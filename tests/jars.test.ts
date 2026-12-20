import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPLIT, addToGoal, anyOver, goalPct, jarStates, splitValid, totalMoney, weeklySaving, weeksToGo } from '../src/lib/jars';
import { formatMoney } from '../src/lib/money';
import type { Kid, Txn } from '../src/lib/types';

const tx = (o: Partial<Txn>): Txn => ({ id: Math.random().toString(), date: '2026-12-05', amount: 1000, type: 'out', jar: 'spend', cat: 'snacks', note: '', ...o });
const kid = (txns: Txn[] = []): Kid => ({ allowance: 100000, split: { ...DEFAULT_SPLIT }, txns, goals: [{ id: 'g', name: 'Bike', emoji: '🚲', target: 100000, saved: 0 }], horizon: 'medium', quiz: [null, null, null] });

test('default split is valid; 99% is not', () => {
  assert.ok(splitValid(DEFAULT_SPLIT));
  assert.ok(!splitValid({ ...DEFAULT_SPLIT, spend: 49 }));
});
test('jar budgets follow the split; spending reduces left and level', () => {
  const s = jarStates(kid([tx({ amount: 25000 })]), '2026-12');
  const spend = s.find((j) => j.jar === 'spend')!;
  assert.equal(spend.budget, 50000); assert.equal(spend.left, 25000); assert.equal(spend.level, 0.5);
  assert.equal(s.find((j) => j.jar === 'save')!.budget, 30000);
});
test('extra income is shared by the split; other months are ignored', () => {
  const s = jarStates(kid([tx({ type: 'in', amount: 100000, cat: 'chores' }), tx({ date: '2026-11-30', amount: 99999 })]), '2026-12');
  assert.equal(s.find((j) => j.jar === 'spend')!.budget, 100000); assert.equal(s.find((j) => j.jar === 'spend')!.spent, 0);
});
test('over budget is flagged and level clamps to 0', () => {
  const s = jarStates(kid([tx({ amount: 60000 })]), '2026-12');
  assert.ok(anyOver(s)); assert.equal(s[0].level, 0); assert.equal(s[0].left, -10000);
});
test('goal: weeks to go, progress, confetti flag when reached, money leaves Save jar', () => {
  const k = kid(), g = k.goals[0], weekly = weeklySaving(jarStates(k, '2026-12'));
  assert.equal(Math.round(weekly), 6923); assert.equal(weeksToGo(g, weekly), 15); assert.equal(weeksToGo(g, 0), null);
  const k2 = addToGoal(k, 'g', 30000, '2026-12-10', 'x', 'goal');
  assert.equal(k2.goals[0].done, undefined); assert.equal(goalPct(k2.goals[0]), 0.3); assert.equal(jarStates(k2, '2026-12').find((j) => j.jar === 'save')!.left, 0);
  assert.equal(totalMoney(jarStates(k2, '2026-12'), k2.goals), 100000);
  const k3 = addToGoal(k2, 'g', 70000, '2026-12-11', 'y', 'goal');
  assert.equal(k3.goals[0].done, '2026-12-11'); assert.equal(weeksToGo(k3.goals[0], weekly), 0);
});
test('formatMoney: Rp, Indonesian grouping', () => {
  assert.match(formatMoney(15250000, 'id'), /^Rp\s?15\.250\.000$/);
  assert.equal(formatMoney(NaN), '–');
});
