import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, addHolding, addPortfolio, deletePortfolio, editPortfolio, gainOf, gainPct, holdingsOf, investLeft, mixOf, mixTip, monthsUntil, portfolioValue, projArgs, putIn, statsOf, takeOut, targetEta, targetPct, totalValue, updateValue } from '../src/lib/portfolio';
import { jarStates } from '../src/lib/jars';
import { newKid, newPortfolio } from '../src/lib/kid';
import { SEED_MACRO } from '../src/lib/advisor';
import { project } from '../src/lib/projection';
import type { Holding, Kid, Portfolio } from '../src/lib/types';

const D = '2026-12-10', M = '2026-12';
const h = (o: Partial<Holding> = {}): Holding => ({ id: 'h1', name: 'Index fund', kind: 'stocks', invested: 0, value: 0, updated: D, note: '', ...o });
const pf = (id: string, hs: Holding[] = [], o: Partial<Portfolio> = {}): Portfolio => ({ ...newPortfolio(id, id), holdings: hs, ...o });
/** Invest jar budget = 10.000 a month. */
const kid = (ps: Portfolio[] = [pf('p1', [h()])]): Kid => ({ ...newKid(), allowance: 100000, portfolios: ps });
const ok = (r: ReturnType<typeof putIn>) => { assert.ok(r.ok); return (r as { ok: true; kid: Kid }).kid; };

test('put in moves money out of the Invest jar into the holding, tagged with the portfolio', () => {
  assert.equal(investLeft(kid(), D), 10000);
  const k = ok(putIn(kid(), 'p1', 'h1', 4000, D, 't1', 'x')), x = k.portfolios[0].holdings[0];
  assert.equal(x.invested, 4000); assert.equal(x.value, 4000);
  assert.deepEqual([k.txns[0].type, k.txns[0].jar, k.txns[0].cat, k.txns[0].amount, k.txns[0].portfolioId], ['out', 'invest', 'invest', 4000, 'p1']);
  assert.equal(investLeft(k, D), 6000);
});
test('buy guard is per Invest jar (shared by all portfolios), and a holding only works inside its own portfolio', () => {
  const two = kid([pf('p1', [h()]), pf('p2', [h({ id: 'h2' })])]);
  const a = ok(putIn(two, 'p1', 'h1', 7000, D, 't1', ''));
  assert.deepEqual(putIn(a, 'p2', 'h2', 3001, D, 't2', ''), { ok: false, error: 'jar' }); // only 3.000 left for ANY portfolio
  const b = ok(putIn(a, 'p2', 'h2', 3000, D, 't2', ''));
  assert.deepEqual([b.portfolios[0].holdings[0].value, b.portfolios[1].holdings[0].value], [7000, 3000]);
  assert.deepEqual(putIn(two, 'p2', 'h1', 5, D, 't', ''), { ok: false, error: 'missing' }); // h1 lives in p1
  assert.deepEqual(putIn(two, 'nope', 'h1', 5, D, 't', ''), { ok: false, error: 'missing' });
  assert.deepEqual(putIn(kid(), 'p1', 'h1', 0, D, 't', ''), { ok: false, error: 'amount' });
  assert.equal(putIn(kid(), 'p1', 'h1', 10000, D, 't', '').ok, true);
});
test('take out returns value to the Save jar; per-holding sell guard; cost basis shrinks in proportion', () => {
  const start = kid([pf('p1', [h({ invested: 10000, value: 20000 })]), pf('p2', [h({ id: 'h2', invested: 100, value: 100 })])]), saveBefore = jarStates(start, M).find((j) => j.jar === 'save')!.left;
  const k = ok(takeOut(start, 'p1', 'h1', 5000, D, 't', 'x')), x = k.portfolios[0].holdings[0];
  assert.deepEqual([x.value, x.invested, k.portfolios[1].holdings[0].value, k.txns[0].portfolioId], [15000, 7500, 100, 'p1']);
  assert.equal(jarStates(k, M).find((j) => j.jar === 'save')!.left, saveBefore + 5000);
  assert.equal(jarStates(k, M).find((j) => j.jar === 'spend')!.left, jarStates(start, M).find((j) => j.jar === 'spend')!.left);
  assert.deepEqual(takeOut(start, 'p2', 'h2', 101, D, 't', ''), { ok: false, error: 'holding' }); // p2 only holds 100, p1's money doesn't count
  assert.equal(takeOut(start, 'p1', 'h1', 20000, D, 't', '').ok, true);
});
test('update value, gain and %', () => {
  const k = updateValue(kid([pf('p1', [h({ invested: 10000, value: 10000 })])]), 'p1', 'h1', 12500, D), x = k.portfolios[0].holdings[0];
  assert.equal(gainOf(x), 2500); assert.equal(gainPct(x), 25);
  assert.equal(gainPct(h()), 0); assert.equal(gainOf({ invested: 100, value: 60 }), -40);
});
test('totals across portfolios', () => {
  const k = kid([pf('a', [h({ id: '1', invested: 100, value: 160 }), h({ id: '2', kind: 'cash', invested: 50, value: 40 })]), pf('b', [h({ id: '3', kind: 'bonds', invested: 200, value: 200 })])]);
  assert.equal(totalValue(k), 400); assert.deepEqual(statsOf(holdingsOf(k)), { value: 400, invested: 350, gain: 50 });
  assert.equal(portfolioValue(holdingsOf(k, 'a')), 200); assert.equal(holdingsOf(k, 'zzz').length, 0); assert.equal(holdingsOf(k, ALL).length, 3);
  assert.deepEqual(mixOf(holdingsOf(k)), { cash: 10, bonds: 50, stocks: 40 });
});
test('mix is by value and sums to 100; empty is all zero; tip points at the biggest gap', () => {
  const hs = [h({ id: 'a', kind: 'cash', value: 500 }), h({ id: 'b', kind: 'bonds', value: 300 }), h({ id: 'c', kind: 'stocks', value: 200 })];
  assert.deepEqual(mixOf(hs), { cash: 50, bonds: 30, stocks: 20 }); assert.deepEqual(mixOf([]), { cash: 0, bonds: 0, stocks: 0 });
  const rec = { cash: 30, bonds: 40, stocks: 30 };
  assert.equal(mixTip(rec, rec, false).key, 'pf.tip.ok'); assert.equal(mixTip({ cash: 50, bonds: 20, stocks: 30 }, rec, false).key, 'pf.tip.more.bonds'); assert.equal(mixTip(rec, rec, true).key, 'pf.tip.start');
});
test('add / edit / delete portfolios: empty deletes, non-empty needs a destination, last one stays, invest history follows', () => {
  let k = kid([pf('a', [h({ id: '1', value: 50 })]), pf('b'), pf('c')]);
  k = { ...k, txns: [{ id: 't', date: D, amount: 5, type: 'out', jar: 'invest', cat: 'invest', note: '', portfolioId: 'a' }] };
  assert.deepEqual(deletePortfolio(k, 'a'), { ok: false, error: 'notEmpty' });
  assert.deepEqual(deletePortfolio(k, 'a', 'a'), { ok: false, error: 'notEmpty' }); // can't move into itself
  assert.deepEqual(deletePortfolio(k, 'nope'), { ok: false, error: 'missing' });
  const moved = ok(deletePortfolio(k, 'a', 'b'));
  assert.deepEqual(moved.portfolios.map((p) => p.id), ['b', 'c']); assert.equal(moved.portfolios[0].holdings[0].id, '1'); assert.equal(moved.txns[0].portfolioId, 'b'); assert.equal(totalValue(moved), 50);
  assert.deepEqual(ok(deletePortfolio(k, 'c')).portfolios.map((p) => p.id), ['a', 'b']);
  assert.deepEqual(deletePortfolio(kid([pf('only')]), 'only'), { ok: false, error: 'last' });
  const e = editPortfolio(addPortfolio(k, pf('d')), 'd', { name: 'Holiday', emoji: '✈️', target: 900, horizon: 'short' });
  assert.deepEqual([e.portfolios[3].name, e.portfolios[3].target, e.portfolios[3].horizon], ['Holiday', 900, 'short']);
  assert.equal(addHolding(k, 'b', h({ id: 'n' })).portfolios[1].holdings[0].id, 'n');
});
test('ETA to target: reached → 0, grows with monthly Invest money, shared between portfolios, null without target or contributions', () => {
  const noRate = { ...newKid().proj, rates: { cash: 0, bonds: 0, stocks: 0 }, raise: 0, years: 3 };
  const mk = (ps: Portfolio[], split = { spend: 50, save: 30, share: 10, invest: 10 }): Kid => ({ ...newKid(), allowance: 100000, split, proj: noRate, portfolios: ps, autoInvest: false }); // auto-invest off: Invest money is shared equally
  const one = mk([pf('p', [h({ value: 20000 })], { target: 50000 })]);
  assert.equal(targetEta(one, one.portfolios[0], SEED_MACRO, D), 3); // 20.000 + 10.000 × 3 months, no growth
  const two = mk([pf('p', [h({ value: 20000 })], { target: 50000 }), pf('q')]);
  assert.equal(targetEta(two, two.portfolios[0], SEED_MACRO, D), 6); // half of the Invest money each: 5.000 × 6
  assert.equal(targetEta(mk([pf('p', [h({ value: 60000 })], { target: 50000 })]), pf('p', [h({ value: 60000 })], { target: 50000 }), SEED_MACRO, D), 0);
  assert.equal(targetEta(one, { ...one.portfolios[0], target: undefined }, SEED_MACRO, D), null);
  const dry = mk([pf('p', [h({ value: 1000 })], { target: 50000 })], { spend: 60, save: 30, share: 10, invest: 0 });
  assert.equal(targetEta(dry, dry.portfolios[0], SEED_MACRO, D), null);
  assert.equal(targetPct(one.portfolios[0]), 0.4); assert.equal(targetPct(pf('x')), 0);
});
test('projection scope: one portfolio projects only its own money; ALL matches the whole kid', () => {
  const k = { ...kid([pf('a', [h({ id: '1', kind: 'cash', value: 1000 })]), pf('b', [h({ id: '2', kind: 'stocks', value: 3000 })], { horizon: 'long' })]), autoInvest: false };
  const all = projArgs(k, SEED_MACRO, ALL, D), a = projArgs(k, SEED_MACRO, 'a', D), b = projArgs(k, SEED_MACRO, 'b', D);
  assert.deepEqual(all.start.buckets, { cash: 1000, bonds: 0, stocks: 3000 }); assert.deepEqual(a.start.buckets, { cash: 1000, bonds: 0, stocks: 0 });
  assert.equal(a.investShare, 0.5); assert.equal(a.start.save, 0);
  assert.ok(b.mix.stocks > a.mix.stocks); // own horizon changes the advisor's mix
  const ra = project(a), rb = project(b);
  assert.ok(Math.abs(ra.total - ra.months[35].portfolio) < 1e-6); // total = just that portfolio
  assert.ok(Math.abs(project(all).total - (project(all).months[35].saveBal + project(all).months[35].portfolio)) < 1e-6);
  assert.ok(rb.total > ra.total);
});
test('monthsUntil', () => { assert.equal(monthsUntil('2026-12-20', '2027-03-01'), 3); assert.equal(monthsUntil('2026-12-20', '2026-01-01'), 0); });
