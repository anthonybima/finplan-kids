import test from 'node:test';
import assert from 'node:assert/strict';
import { addTxns, catchUp, investByPlan, editTxn, removeTxn, restoreTxn, splitByPlan, type AutoCtx } from '../src/lib/autoinvest';
import { SEED_MACRO } from '../src/lib/advisor';
import { migrateKid, newKid } from '../src/lib/kid';
import { ALL, cashIn, holdingsOf, investLeft, jarsTotal, mainPf, netWorth, planMix, portfolioValue, projArgs, takeOut, totalValue } from '../src/lib/portfolio';
import { project } from '../src/lib/projection';
import { draftToTxn, type Draft } from '../src/lib/scan';
import type { Holding, Kid, Txn } from '../src/lib/types';

const D = '2026-12-10';
let n = 0;
const ids = () => `id${++n}`;
const names = { cash: 'Savings account', bonds: 'ORI / SBR government bond', stocks: 'Index fund' };
const base = (o: Partial<Kid> = {}): Kid => ({ ...newKid(), allowance: 100000, ...o }); // Invest jar = 10%
const ctx = (k: Kid): AutoCtx => ({ mix: planMix(k, SEED_MACRO), names, newId: ids });
const inc = (amount: number, id = 'inc1', o: Partial<Txn> = {}): Txn => ({ id, date: D, amount, type: 'in', jar: 'spend', cat: 'chores', note: 'x', ...o });
const autos = (k: Kid) => k.txns.filter((t) => t.autoFrom !== undefined);
const hs = (k: Kid) => holdingsOf(k);

test('split by plan: whole rupiah, remainder to cash, always sums to the amount', () => {
  const mix = { cash: 30, bonds: 40, stocks: 30 };
  assert.deepEqual(splitByPlan(10001, mix), { cash: 3001, bonds: 4000, stocks: 3000 });
  assert.deepEqual(splitByPlan(7, { cash: 34, bonds: 33, stocks: 33 }), { cash: 3, bonds: 2, stocks: 2 });
  for (const a of [0, 1, 99, 12345, 999999]) { const s = splitByPlan(a, mix); assert.equal(s.cash + s.bonds + s.stocks, a); }
  assert.deepEqual(splitByPlan(-5, mix), { cash: 0, bonds: 0, stocks: 0 });
});

test('income auto-invests the Invest share into My portfolio, creating the three holdings by Pip\'s plan', () => {
  const k0 = base(), c = ctx(k0), mix = c.mix, r = addTxns(k0, [inc(50000)], c), k = r.kid; // Invest share = 5.000
  assert.equal(r.moved, 5000);
  const a = autos(k); assert.equal(a.length, 1);
  assert.deepEqual([a[0].type, a[0].jar, a[0].cat, a[0].portfolioId, a[0].autoFrom, a[0].note, a[0].amount], ['out', 'invest', 'invest', 'main', 'inc1', 'Auto-invest from allowance', 5000]);
  const by = (kind: string) => hs(k).find((h) => h.kind === kind)!;
  const s = splitByPlan(5000, mix);
  assert.deepEqual([by('cash').name, by('bonds').name, by('stocks').name].sort(), Object.values(names).sort());
  for (const kind of ['cash', 'bonds', 'stocks'] as const) if (s[kind]) assert.deepEqual([by(kind).value, by(kind).invested], [s[kind], s[kind]]);
  assert.equal(portfolioValue(hs(k)), 5000);
  assert.equal(investLeft(k, D), 10000); // jar got 5.000 more, 5.000 left it
});

test('existing holdings are reused (first of each kind); none are duplicated', () => {
  const h = (id: string, kind: Holding['kind'], v = 0): Holding => ({ id, name: id, kind, invested: v, value: v, updated: '', note: '' });
  const k0 = base(); k0.portfolios = [{ ...mainPf(k0), holdings: [h('c1', 'cash', 100), h('c2', 'cash'), h('s1', 'stocks')] }];
  const k = addTxns(k0, [inc(50000)], ctx(k0)).kid;
  assert.equal(hs(k).filter((x) => x.kind === 'cash').length, 2); assert.equal(hs(k).filter((x) => x.kind === 'stocks').length, 1);
  assert.equal(hs(k).find((x) => x.id === 'c2')!.value, 0); // the first cash holding got the money
  assert.equal(portfolioValue(hs(k)), 5100);
  const again = addTxns(k, [inc(50000, 'inc2')], ctx(k)).kid;
  assert.equal(hs(again).length, hs(k).length); assert.equal(portfolioValue(hs(again)), 10100);
});

test('editing income re-does its auto-invest; deleting reverses it (never below 0)', () => {
  const k0 = base(), k1 = addTxns(k0, [inc(50000)], ctx(k0)).kid;
  const e = editTxn(k1, inc(100000), ctx(k1)); assert.equal(e.moved, 10000);
  assert.equal(portfolioValue(hs(e.kid)), 10000); assert.equal(autos(e.kid).length, 1); assert.equal(autos(e.kid)[0].amount, 10000);
  const gone = removeTxn(e.kid, 'inc1'); assert.equal(gone.hadAuto, true);
  assert.equal(autos(gone.kid).length, 0); assert.equal(gone.kid.txns.length, 0);
  assert.ok(hs(gone.kid).every((x) => x.value === 0 && x.invested === 0));
  // part of it was taken out already: reversal stops at 0, not below
  const stock = hs(e.kid).find((x) => x.kind === 'stocks')!, out = takeOut(e.kid, 'main', stock.id, stock.value, D, 'tk', 'x'); assert.ok(out.ok);
  const g2 = removeTxn((out as { ok: true; kid: Kid }).kid, 'inc1').kid;
  assert.ok(hs(g2).every((x) => x.value >= 0 && x.invested >= 0));
  // undo brings it back
  const u = restoreTxn(gone.kid, inc(100000), 0, true, ctx(gone.kid)); assert.equal(u.moved, 10000); assert.equal(portfolioValue(hs(u.kid)), 10000);
  // editing an income that is not auto-invested (old data) does not start it retroactively
  const old = { ...base(), txns: [inc(50000)] }, ed = editTxn(old, inc(60000), ctx(old)); assert.equal(ed.moved, 0); assert.equal(autos(ed.kid).length, 0);
});

test('income read from a scan triggers it too; expenses, take-outs and direct money-in do not', () => {
  const d: Draft = { id: 's1', date: D, description: 'Uang saku', amount: 100000, type: 'in', jar: 'spend', cat: 'allowance', keep: true, dup: false };
  const k0 = base(), r = addTxns(k0, [draftToTxn(d), draftToTxn({ ...d, id: 's2', type: 'out', description: 'Kopi', cat: 'snacks', amount: 20000 }), inc(5000, 'd1', { direct: true, jar: 'save' })], ctx(k0));
  assert.equal(r.moved, 10000); assert.equal(autos(r.kid)[0].autoFrom, 's1'); assert.equal(autos(r.kid).length, 1);
});

test('switching it off: no auto-invest; catch-up still works by hand', () => {
  const k0 = base({ autoInvest: false }), r = addTxns(k0, [inc(50000)], ctx(k0));
  assert.equal(r.moved, 0); assert.equal(autos(r.kid).length, 0); assert.equal(hs(r.kid).length, 0);
  assert.equal(investLeft(r.kid, D), 15000);
  const c = catchUp(r.kid, D, ctx(r.kid)); assert.equal(c.moved, 15000); assert.equal(investLeft(c.kid, D), 0); assert.equal(portfolioValue(hs(c.kid)), 15000);
  assert.equal(autos(c.kid)[0].autoFrom, ''); // not tied to an income txn: stays when income is deleted
  assert.equal(catchUp(c.kid, D, ctx(c.kid)).moved, 0);
});

test('totals: jars counted once, and moving jar → portfolio never changes what the kid has', () => {
  const k0 = base({ txns: [inc(40000, 'old')] }), before = netWorth(k0, D);
  assert.equal(cashIn(k0, ALL, D), jarsTotal(k0, D)); assert.equal(cashIn(k0, 'main', D), jarsTotal(k0, D)); assert.equal(cashIn(k0, 'other', D), 0);
  assert.equal(jarsTotal(k0, D), 140000); assert.equal(before, 140000);
  const k = addTxns(k0, [inc(50000)], ctx(k0)).kid;
  assert.equal(netWorth(k, D), before + 50000);
  assert.equal(totalValue(k) + jarsTotal(k, D), netWorth(k, D)); // no goals: portfolio total (investments + jars) = Home total
  assert.equal(jarsTotal(k, D), 190000 - 5000 - 0 - (totalValue(k) - 5000));
});

test('projection: with auto-invest on, My portfolio gets the whole Invest share and others get none', () => {
  const two = base(); two.portfolios = [...two.portfolios, { id: 'p2', name: 'Trip', emoji: '✈️', holdings: [] }];
  const m = project(projArgs(two, SEED_MACRO, 'main', D)).months[0], o = project(projArgs(two, SEED_MACRO, 'p2', D)).months[0];
  assert.equal(Math.round(m.invest), 10000); assert.equal(o.invest, 0);
  const off = { ...two, autoInvest: false };
  assert.equal(Math.round(project(projArgs(off, SEED_MACRO, 'main', D)).months[0].invest), 5000);
  assert.equal(Math.round(project(projArgs(off, SEED_MACRO, 'p2', D)).months[0].invest), 5000);
});

test('migration: old kids get autoInvest on, a saved off stays off, old income is not touched', () => {
  const old = { allowance: 1, txns: [inc(1000)] };
  const k = migrateKid(old as never); assert.equal(k.autoInvest, true); assert.equal(k.txns.length, 1); assert.equal(autos(k).length, 0);
  assert.equal(migrateKid({ autoInvest: false } as never).autoInvest, false);
  assert.equal(migrateKid({ autoInvest: 'yes' } as never).autoInvest, true);
});

test('monthly allowance: invested once per month, keyed; running twice or on a second device adds nothing', async () => {
  const { syncAllowance, dedupeAllowance } = await import('../src/lib/autoinvest');
  const k0 = base(), a = syncAllowance(k0, '2026-12-05', ctx(k0));
  assert.equal(a.moved, 10000); assert.equal(autos(a.kid)[0].autoFrom, 'allowance:2026-12'); assert.equal(portfolioValue(hs(a.kid)), 10000); assert.equal(investLeft(a.kid, D), 0);
  const again = syncAllowance(a.kid, '2026-12-20', ctx(a.kid)); assert.equal(again.moved, 0); assert.equal(again.kid, a.kid);
  const dev2 = migrateKid(JSON.parse(JSON.stringify(a.kid))); assert.equal(syncAllowance(dev2, '2026-12-21', ctx(dev2)).moved, 0);
  // two devices both created it before syncing: the merge keeps one
  const k1 = { ...a.kid, allowance: 200000 }, second = investByPlan(k1, 10000, D, 'allowance:2026-12', ctx(k1)); // a second device's copy of the same month
  assert.equal(autos(second.kid).length, 2); assert.equal(portfolioValue(hs(second.kid)), 20000);
  const fixed = dedupeAllowance(second.kid); assert.equal(autos(fixed).length, 1); assert.equal(portfolioValue(hs(fixed)), 10000);
  assert.equal(dedupeAllowance(a.kid), a.kid);
});
test('monthly allowance: rollover adds the new month only (no back-fill); change mid-month adjusts; off keeps, on starts', async () => {
  const { syncAllowance } = await import('../src/lib/autoinvest');
  const k0 = base(), dec = syncAllowance(k0, '2026-12-05', ctx(k0)).kid, jan = syncAllowance(dec, '2027-01-01', ctx(dec));
  assert.equal(jan.moved, 10000); assert.deepEqual(autos(jan.kid).map((t) => t.autoFrom).sort(), ['allowance:2026-12', 'allowance:2027-01']); assert.equal(portfolioValue(hs(jan.kid)), 20000);
  assert.equal(syncAllowance(k0, '2027-01-01', ctx(k0)).moved, 10000); assert.equal(autos(syncAllowance(k0, '2027-01-01', ctx(k0)).kid).length, 1); // earlier months are not back-filled
  const up = syncAllowance({ ...dec, allowance: 200000 }, '2026-12-15', ctx(dec)); // 10% of 200.000
  assert.equal(portfolioValue(hs(up.kid)), 20000); assert.equal(autos(up.kid).length, 1); assert.equal(autos(up.kid)[0].amount, 20000);
  const down = syncAllowance({ ...dec, allowance: 50000 }, '2026-12-15', ctx(dec));
  assert.equal(portfolioValue(hs(down.kid)), 5000); assert.ok(hs(down.kid).every((x) => x.value >= 0 && x.invested >= 0));
  const zero = syncAllowance({ ...dec, allowance: 0 }, '2026-12-15', ctx(dec)); assert.equal(autos(zero.kid).length, 0); assert.equal(portfolioValue(hs(zero.kid)), 0);
  const off = syncAllowance({ ...dec, autoInvest: false, allowance: 200000 }, '2026-12-15', ctx(dec)); assert.equal(off.kid.txns, dec.txns); assert.equal(off.moved, 0);
  const fresh = { ...base(), autoInvest: false }, still = syncAllowance(fresh, '2026-12-05', ctx(fresh)); assert.equal(still.moved, 0);
  assert.equal(syncAllowance({ ...fresh, autoInvest: true }, '2026-12-05', ctx(fresh)).moved, 10000);
});
