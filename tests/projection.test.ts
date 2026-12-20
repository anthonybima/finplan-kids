import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_MONTHS, project, type ProjArgs } from '../src/lib/projection';
import { DEFAULT_PROJ } from '../src/lib/kid';

const zero = { cash: 0, bonds: 0, stocks: 0 };
const base = (o: Partial<ProjArgs> = {}, inp: Partial<typeof DEFAULT_PROJ> = {}): ProjArgs => ({
  start: { save: 0, buckets: { ...zero } }, allowance: 100000, split: { spend: 50, save: 30, share: 10, invest: 10 },
  inputs: { ...DEFAULT_PROJ, raise: 0, years: 3, rates: { ...zero }, ...inp }, mix: { cash: 30, bonds: 40, stocks: 30 }, ...o,
});
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('income is split into jars by the kid’s percentages', () => {
  const m = project(base()).months[0];
  assert.deepEqual([m.spend, m.save, m.share, m.invest], [50000, 30000, 10000, 10000]);
  near(m.spend + m.save + m.share + m.invest, m.income);
});
test('Save accumulates, Spend and Share are not kept, starting balance counts', () => {
  const r = project(base({ start: { save: 5000, buckets: { ...zero } } }));
  near(r.saved, 5000 + 30000 * 36);
  near(r.given, 10000 * 36); near(r.spent, 50000 * 36);
  near(r.total, r.saved + 10000 * 36); // zero rates: no growth
  assert.equal(r.growth, 0);
});
test('chores and yearly gifts (spread over 12 months) add to income', () => {
  const m = project(base({}, { chores: 20000, gifts: 120000 })).months[0];
  near(m.income, 100000 + 20000 + 10000);
});
test('yearly raise lifts income each new year, not each month', () => {
  const r = project(base({}, { raise: 10 }));
  near(r.months[11].income, 100000); near(r.months[12].income, 110000); near(r.months[24].income, 121000);
});
test('invest money follows the advisor mix and compounds monthly per bucket', () => {
  const r = project(base({ start: { save: 0, buckets: { cash: 1000000, bonds: 0, stocks: 0 } }, allowance: 0 }, { rates: { cash: 12, bonds: 0, stocks: 0 }, years: 1 }));
  near(r.months[11].buckets.cash, 1000000 * 1.01 ** 12, 1e-4);
  near(r.growth, 1000000 * (1.01 ** 12 - 1), 1e-4);
  const m1 = project(base({}, { rates: { cash: 12, bonds: 6, stocks: 0 } })).months;
  near(m1[0].buckets.cash, 3000); near(m1[0].buckets.bonds, 4000); near(m1[0].buckets.stocks, 3000); // 10.000 invest split 30/40/30, deposits earn nothing in their first month
  near(m1[1].buckets.cash, 3000 * 1.01 + 3000);
  near(m1[1].buckets.bonds, 4000 * 1.005 + 4000);
});
test('growth only adds on top: higher rates give a bigger total', () => {
  const lo = project(base({}, { rates: { cash: 4, bonds: 6.5, stocks: 9 } })), no = project(base());
  assert.ok(lo.total > no.total && lo.growth > 0);
  near(lo.total, lo.saved + lo.invested + lo.growth);
});
test('years rows: one per year, totals grow, headline matches last row', () => {
  const r = project(base({}, { years: 5, rates: { cash: 4, bonds: 6.5, stocks: 9 } }));
  assert.equal(r.years.length, 5);
  for (let i = 1; i < 5; i++) assert.ok(r.years[i].total > r.years[i - 1].total);
  near(r.years[4].total, r.total);
  assert.equal(r.months.length, MAX_MONTHS);
});
test('what-if: extra monthly saving adds exactly that much per month', () => {
  const a = project(base()), b = project(base({ extraSave: 10000 }));
  near(b.total - a.total, 10000 * 36); near(b.months[0].save, 40000);
});
test('goal ETA: months of saving needed; 0 when full; null when never or beyond 10 years', () => {
  const r = project(base({ goalNeeds: [30000, 300000, 0, 45000, 1e12] }));
  assert.deepEqual(r.goalEta, [1, 10, 0, 2, null]);
  assert.deepEqual(project(base({ split: { spend: 100, save: 0, share: 0, invest: 0 }, goalNeeds: [1] })).goalEta, [null]);
  assert.deepEqual(project(base({ extraSave: 10000, goalNeeds: [300000] })).goalEta, [8]);
});
test('goal ETA can reach past the chosen horizon (years=1, 7 months still fine, 40 months too)', () => {
  const r = project(base({ goalNeeds: [30000 * 40] }, { years: 1 }));
  assert.equal(r.goalEta[0], 40);
});
