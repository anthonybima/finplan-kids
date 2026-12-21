import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROJ, MAIN_PF, migrateKid, newKid } from '../src/lib/kid';
import { holdingsOf } from '../src/lib/portfolio';

test('old saved kid (no holdings / projection) loads with defaults and keeps its data', () => {
  const old = { allowance: 250000, split: { spend: 40, save: 40, share: 10, invest: 10 }, txns: [{ id: 'a', date: '2026-12-01', amount: 5, type: 'out', jar: 'spend', cat: 'snacks', note: '' }], goals: [], horizon: 'long', quiz: [1, 2, 0] };
  const k = migrateKid(old as never);
  assert.deepEqual(holdingsOf(k), []); assert.equal(k.portfolios.length, 1); assert.deepEqual(k.proj, DEFAULT_PROJ);
  assert.equal(k.allowance, 250000); assert.equal(k.txns.length, 1); assert.equal(k.horizon, 'long');
  assert.deepEqual(DEFAULT_PROJ.rates, { cash: 4, bonds: 6.5, stocks: 9 }); assert.equal(DEFAULT_PROJ.years, 3);
});
test('empty / null input gives a fresh kid; defaults are not shared between kids', () => {
  assert.deepEqual(migrateKid({}), newKid()); assert.deepEqual(migrateKid(null), newKid());
  const a = newKid(), b = newKid(); a.proj.rates.cash = 99; assert.equal(b.proj.rates.cash, 4); assert.equal(DEFAULT_PROJ.rates.cash, 4);
});
test('partial projection keeps what was saved, fills the rest; junk is repaired', () => {
  const k = migrateKid({ proj: { years: 7, rates: { stocks: 12 } } } as never);
  assert.equal(k.proj.years, 7); assert.deepEqual(k.proj.rates, { cash: 4, bonds: 6.5, stocks: 12 });
  const bad = migrateKid({ proj: { years: 99, raise: -5, chores: 'x' }, holdings: [{ id: 'ok', kind: 'cash', name: 'A', value: 5 }, { id: 'bad', kind: 'gold' }, null, 'x'] } as never), bh = holdingsOf(bad);
  assert.equal(bad.proj.years, 10); assert.equal(bad.proj.raise, 0); assert.equal(bad.proj.chores, 0);
  assert.equal(bh.length, 1); assert.deepEqual([bh[0].value, bh[0].invested, bh[0].note], [5, 0, '']);
});
test('holdings and projection survive a save → load round trip (what the server sync sends)', () => {
  const k = { ...newKid(), portfolios: [{ id: 'p', name: 'School 🎓', emoji: '🎓', target: 5000, targetDate: '2028-06-01', horizon: 'long' as const, holdings: [{ id: 'h', name: 'ORI', kind: 'bonds' as const, invested: 1000, value: 1100, updated: '2026-12-01', note: 'n' }] }], proj: { ...DEFAULT_PROJ, years: 5, gifts: 500000 } };
  assert.deepEqual(migrateKid(JSON.parse(JSON.stringify(k))), k);
});

test('legacy flat holdings become ONE portfolio (ids kept) and invest txns link to it; non-invest txns are untouched', () => {
  const hs = [{ id: 'h1', name: 'A', kind: 'cash', invested: 10, value: 12, updated: '', note: '' }, { id: 'h2', name: 'B', kind: 'stocks', invested: 5, value: 4, updated: '', note: '' }];
  const txns = [{ id: 't1', date: '2026-12-01', amount: 10, type: 'out', jar: 'invest', cat: 'invest', note: '' }, { id: 't2', date: '2026-12-01', amount: 3, type: 'out', jar: 'spend', cat: 'snacks', note: '' }];
  const k = migrateKid({ holdings: hs, txns } as never);
  assert.equal(k.portfolios.length, 1); assert.equal(k.portfolios[0].id, MAIN_PF); assert.equal(k.portfolios[0].name, 'My portfolio');
  assert.deepEqual(k.portfolios[0].holdings.map((h) => h.id), ['h1', 'h2']);
  assert.equal(k.txns[0].portfolioId, MAIN_PF); assert.equal(k.txns[1].portfolioId, undefined);
  assert.equal('holdings' in k, false);
  assert.deepEqual(migrateKid(JSON.parse(JSON.stringify(k))), k); // idempotent
});
test('portfolio fields are repaired: bad target / date / horizon dropped, duplicate-free ids kept', () => {
  const k = migrateKid({ portfolios: [{ id: 'a', name: '', emoji: '', target: -5, targetDate: 'soon', horizon: 'forever', holdings: 'x' }, null, { name: 'no id' }] } as never);
  assert.equal(k.portfolios.length, 1); const p = k.portfolios[0];
  assert.deepEqual([p.id, p.target, p.targetDate, p.horizon, p.holdings.length, p.emoji], ['a', undefined, undefined, undefined, 0, '💼']);
});
