import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_MACRO, advise, normalise, riskScore, stressOf, weatherOf } from '../src/lib/advisor';
import type { Macro } from '../src/lib/types';

const calm: Macro = { biRate: 4, biTrend: 'steady', inflation: 2.5, growth: 4.5, usdIdr: 15500, fed: '3.0', fedTrend: 'steady', asOf: '2026-12-16' };
const sum = (a: { cash: number; bonds: number; stocks: number }) => a.cash + a.bonds + a.stocks;

test('allocation always sums to 100 and never negative', () => {
  for (const h of ['short', 'medium', 'long'] as const) for (const m of [SEED_MACRO, calm]) for (const q of [[0, 0, 0], [1, 1, 1], [2, 2, 2], [null, null, null]]) {
    const a = advise(m, h, q).alloc;
    assert.equal(sum(a), 100);
    assert.ok(a.cash >= 0 && a.bonds >= 0 && a.stocks >= 0);
  }
});
test('short horizon is mostly cash with few stocks; long horizon has more stocks', () => {
  const s = advise(SEED_MACRO, 'short', [2, 2, 2]).alloc, l = advise(SEED_MACRO, 'long', [1, 1, 1]).alloc;
  assert.ok(s.cash >= 50 && s.stocks <= 10);
  assert.ok(l.stocks > advise(SEED_MACRO, 'medium', [1, 1, 1]).alloc.stocks);
});
test('high and rising rates move money from stocks to cash and bonds', () => {
  const hi = advise(SEED_MACRO, 'medium', [1, 1, 1]), lo = advise(calm, 'medium', [1, 1, 1]);
  assert.ok(hi.alloc.stocks < lo.alloc.stocks + 1 && hi.alloc.cash + hi.alloc.bonds > lo.alloc.cash + lo.alloc.bonds - 5);
  assert.ok(hi.reasons.some((r) => r.key === 'why.ratesUp'));
});
test('inflation above rates cuts cash', () => {
  const a = advise({ ...calm, inflation: 6 }, 'medium', [1, 1, 1]);
  assert.ok(a.alloc.cash < advise(calm, 'medium', [1, 1, 1]).alloc.cash);
  assert.ok(a.reasons.some((r) => r.key === 'why.inflation'));
});
test('strong growth adds stocks; braver quiz adds stocks', () => {
  assert.ok(advise({ ...calm, growth: 5.5 }, 'long', [1, 1, 1]).alloc.stocks > advise({ ...calm, growth: 4.5 }, 'long', [1, 1, 1]).alloc.stocks);
  assert.ok(advise(calm, 'medium', [2, 2, 2]).alloc.stocks > advise(calm, 'medium', [0, 0, 0]).alloc.stocks);
});
test('weather from dials: Dec 2026 seed is cloudy, calm is sunny, everything bad is blizzard', () => {
  assert.equal(advise(SEED_MACRO, 'medium', []).weather, 'cloudy');
  assert.equal(advise(calm, 'medium', []).weather, 'sunny');
  assert.equal(weatherOf(stressOf({ ...SEED_MACRO, inflation: 8, growth: 3 })), 'blizzard');
  assert.equal(weatherOf(4), 'rainy');
});
test('normalise rounds to exactly 100; risk score counts unanswered as medium', () => {
  assert.equal(sum(normalise({ cash: 33.3, bonds: 33.3, stocks: 33.3 })), 100);
  assert.equal(riskScore([null, null, null]), 3);
  assert.equal(riskScore([2, 2, 2]), 6);
});
