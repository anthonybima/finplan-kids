import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROJ, migrateKid, newKid } from '../src/lib/kid';

test('old saved kid (no holdings / projection) loads with defaults and keeps its data', () => {
  const old = { allowance: 250000, split: { spend: 40, save: 40, share: 10, invest: 10 }, txns: [{ id: 'a', date: '2026-12-01', amount: 5, type: 'out', jar: 'spend', cat: 'snacks', note: '' }], goals: [], horizon: 'long', quiz: [1, 2, 0] };
  const k = migrateKid(old as never);
  assert.deepEqual(k.holdings, []); assert.deepEqual(k.proj, DEFAULT_PROJ);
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
  const bad = migrateKid({ proj: { years: 99, raise: -5, chores: 'x' }, holdings: [{ id: 'ok', kind: 'cash', name: 'A', value: 5 }, { id: 'bad', kind: 'gold' }, null, 'x'] } as never);
  assert.equal(bad.proj.years, 10); assert.equal(bad.proj.raise, 0); assert.equal(bad.proj.chores, 0);
  assert.equal(bad.holdings.length, 1); assert.deepEqual([bad.holdings[0].value, bad.holdings[0].invested, bad.holdings[0].note], [5, 0, '']);
});
test('holdings and projection survive a save → load round trip (what the server sync sends)', () => {
  const k = { ...newKid(), holdings: [{ id: 'h', name: 'ORI', kind: 'bonds' as const, invested: 1000, value: 1100, updated: '2026-12-01', note: 'n' }], proj: { ...DEFAULT_PROJ, years: 5, gifts: 500000 } };
  assert.deepEqual(migrateKid(JSON.parse(JSON.stringify(k))), k);
});
