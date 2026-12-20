import type { Horizon, Macro } from './types';

export type Weather = 'sunny' | 'cloudy' | 'rainy' | 'blizzard';
export const WEATHER_EMOJI: Record<Weather, string> = { sunny: '☀️', cloudy: '⛅', rainy: '🌧️', blizzard: '❄️' };
export interface Alloc { cash: number; bonds: number; stocks: number }
/** A reason = i18n key + params, so the view can translate it. */
export interface Reason { key: string; p?: Record<string, string | number> }
export interface Advice { weather: Weather; stress: number; alloc: Alloc; reasons: Reason[] }

/** Dec 2026 Indonesia (data as of 16 Dec 2026). A parent can edit these in the app. */
export const SEED_MACRO: Macro = { biRate: 6.25, biTrend: 'rising', inflation: 3.01, growth: 5.0, usdIdr: 18200, fed: '4.00–4.25', fedTrend: 'rising', asOf: '2026-12-16' };

const BASE: Record<Horizon, Alloc> = { short: { cash: 75, bonds: 20, stocks: 5 }, medium: { cash: 30, bonds: 40, stocks: 30 }, long: { cash: 10, bonds: 25, stocks: 65 } };
export const RATE_HIGH = 5.5, STRONG_GROWTH = 5, WEAK_GROWTH = 4, WEAK_IDR = 17000, SHORT_STOCK_CAP = 10;

/** Quiz: 3 questions × answers 0 (careful) · 1 (medium) · 2 (brave). Unanswered counts as medium. Returns 0..6. */
export const riskScore = (quiz: (number | null)[]) => [0, 1, 2].reduce((a, i) => a + (quiz[i] ?? 1), 0);

/** 0 (calm) .. 5 (stormy): rising rates, high inflation, slow growth, weak rupiah, rising global rates. */
export function stressOf(m: Macro): number {
  return (m.biTrend === 'rising' ? 1 : 0) + (m.inflation > 5 ? 1 : 0) + (m.growth < WEAK_GROWTH ? 1 : 0) + (m.usdIdr > WEAK_IDR ? 1 : 0) + (m.fedTrend === 'rising' ? 1 : 0);
}
export const weatherOf = (stress: number): Weather => (stress <= 1 ? 'sunny' : stress <= 3 ? 'cloudy' : stress === 4 ? 'rainy' : 'blizzard');

/** Clamp to 0..100, then round so the parts sum to exactly 100 (largest remainder). */
export function normalise(a: Alloc): Alloc {
  const keys: (keyof Alloc)[] = ['cash', 'bonds', 'stocks'];
  const v = keys.map((k) => Math.max(0, a[k]));
  const sum = v.reduce((x, y) => x + y, 0) || 1;
  const raw = v.map((x) => (x * 100) / sum), fl = raw.map(Math.floor);
  let rest = 100 - fl.reduce((x, y) => x + y, 0);
  raw.map((r, i) => [r - fl[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (rest > 0) { fl[i]++; rest--; } });
  return { cash: fl[0], bonds: fl[1], stocks: fl[2] };
}


export function advise(m: Macro, horizon: Horizon, quiz: (number | null)[]): Advice {
  const a: Alloc = { ...BASE[horizon] };
  const reasons: Reason[] = [{ key: `why.h.${horizon}` }];
  const rs = riskScore(quiz);
  if (rs !== 3) { const d = (rs - 3) * 4; a.stocks += d; a.cash -= d / 2; a.bonds -= d / 2; reasons.push({ key: rs > 3 ? 'why.brave' : 'why.careful' }); }
  const high = m.biRate >= RATE_HIGH;
  if (high && m.biTrend === 'rising') { a.cash += 6; a.bonds += 6; a.stocks -= 12; reasons.push({ key: 'why.ratesUp', p: { r: m.biRate } }); }
  else if (high) { a.cash += 3; a.bonds += 3; a.stocks -= 6; reasons.push({ key: 'why.ratesHigh', p: { r: m.biRate } }); }
  else if (m.biTrend === 'falling') { a.cash -= 4; a.bonds += 4; reasons.push({ key: 'why.ratesDown', p: { r: m.biRate } }); }
  if (m.inflation > m.biRate) { a.cash -= 10; a.bonds += 4; a.stocks += 6; reasons.push({ key: 'why.inflation', p: { i: m.inflation, r: m.biRate } }); }
  if (m.growth >= STRONG_GROWTH) { a.stocks += 5; a.cash -= 5; reasons.push({ key: 'why.growthUp', p: { g: m.growth } }); }
  else if (m.growth < WEAK_GROWTH) { a.stocks -= 5; a.cash += 5; reasons.push({ key: 'why.growthDown', p: { g: m.growth } }); }
  if (horizon === 'short') { a.stocks = Math.min(a.stocks, SHORT_STOCK_CAP); a.cash = Math.max(a.cash, 50); }
  a.cash = Math.max(a.cash, 5); // always keep a little cash for surprises
  const stress = stressOf(m);
  return { weather: weatherOf(stress), stress, alloc: normalise(a), reasons };
}
