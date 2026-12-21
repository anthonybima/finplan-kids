import { advise, normalise, type Alloc, type Reason } from './advisor';
import { monthKey } from './format';
import { jarStates, totalMoney } from './jars';
import { etaMonths, project, type ProjArgs } from './projection';
import { JARS, KINDS, type Holding, type JarId, type Kid, type Kind, type Macro, type Portfolio, type Txn } from './types';
import { MAIN_PF } from './kid';

export type PfError = 'amount' | 'jar' | 'holding' | 'missing' | 'last' | 'notEmpty';
export type PfResult = { ok: true; kid: Kid } | { ok: false; error: PfError };
/** The projection / switcher scope: every portfolio together, or one by id. */
export const ALL = 'all';

export const investLeft = (k: Kid, date: string) => jarStates(k, monthKey(date)).find((j) => j.jar === 'invest')?.left ?? 0;
export const gainOf = (h: Pick<Holding, 'invested' | 'value'>) => h.value - h.invested;
export const gainPct = (h: Pick<Holding, 'invested' | 'value'>) => (h.invested > 0 ? ((h.value - h.invested) / h.invested) * 100 : 0);
export const sumBy = (hs: Holding[], f: (h: Holding) => number) => hs.reduce((a, h) => a + f(h), 0);
export const portfolioValue = (hs: Holding[]) => sumBy(hs, (h) => h.value);
export const bucketValues = (hs: Holding[]): Record<Kind, number> => ({ cash: sumBy(hs.filter((h) => h.kind === 'cash'), (h) => h.value), bonds: sumBy(hs.filter((h) => h.kind === 'bonds'), (h) => h.value), stocks: sumBy(hs.filter((h) => h.kind === 'stocks'), (h) => h.value) });
/** The mix of what the kid holds, in % (sums to 100; all zero when nothing is held). */
export const mixOf = (hs: Holding[]): Alloc => (portfolioValue(hs) > 0 ? normalise(bucketValues(hs)) : { cash: 0, bonds: 0, stocks: 0 });

/** Holdings of one portfolio, or of all of them. */
export const holdingsOf = (k: Kid, sel: string = ALL): Holding[] => (sel === ALL ? k.portfolios.flatMap((p) => p.holdings) : k.portfolios.find((p) => p.id === sel)?.holdings ?? []);
export const pfById = (k: Kid, id: string | undefined) => k.portfolios.find((p) => p.id === id);
/** "My portfolio": where the jars' cash shows and auto-invest lands (falls back to the first one if it was deleted). */
export const mainPf = (k: Kid): Portfolio => pfById(k, MAIN_PF) ?? k.portfolios[0];
/** What each jar holds right now (this month's money left). */
export const jarCash = (k: Kid, date: string): Record<JarId, number> => Object.fromEntries(jarStates(k, monthKey(date)).map((j) => [j.jar, j.left])) as Record<JarId, number>;
export const jarsTotal = (k: Kid, date: string) => JARS.reduce((a, j) => a + jarCash(k, date)[j], 0);
/** Jar cash counted in a scope: once, in My portfolio and in "all"; never in another portfolio. */
export const cashIn = (k: Kid, sel: string, date: string) => (sel === ALL || sel === mainPf(k).id ? jarsTotal(k, date) : 0);
/** Pip's recommended mix for My portfolio (its own horizon, else the kid's). */
export const planMix = (k: Kid, macro: Macro): Alloc => advise(macro, mainPf(k).horizon ?? k.horizon, k.quiz).alloc;
export const totalValue = (k: Kid) => portfolioValue(holdingsOf(k));
/** Everything the kid has: jars + goals + investments, each counted once (money moving jar → portfolio never changes it). */
export const netWorth = (k: Kid, date: string) => totalMoney(jarStates(k, monthKey(date)), k.goals) + totalValue(k);
/** Value, cost and gain of a holdings list: one object for any scope. */
export const statsOf = (hs: Holding[]) => ({ value: portfolioValue(hs), invested: sumBy(hs, (h) => h.invested), gain: sumBy(hs, gainOf) });
/** 0..1 progress of a portfolio towards its target (0 when it has none). */
export const targetPct = (p: Portfolio) => (p.target && p.target > 0 ? Math.min(1, portfolioValue(p.holdings) / p.target) : 0);

const mapPf = (k: Kid, id: string, f: (p: Portfolio) => Portfolio): Kid => ({ ...k, portfolios: k.portfolios.map((p) => (p.id === id ? f(p) : p)) });
const mapHolding = (k: Kid, pid: string, hid: string, f: (h: Holding) => Holding, txn?: Txn): Kid => {
  const next = mapPf(k, pid, (p) => ({ ...p, holdings: p.holdings.map((h) => (h.id === hid ? f(h) : h)) }));
  return txn ? { ...next, txns: [{ ...txn, portfolioId: pid }, ...next.txns] } : next;
};
const find = (k: Kid, pid: string, hid: string) => pfById(k, pid)?.holdings.find((h) => h.id === hid);
/** Money into / out of a holding (no txn): out shrinks cost in proportion and never goes below 0. */
export const grow = (k: Kid, pid: string, hid: string, amount: number, date: string): Kid => mapHolding(k, pid, hid, (h) => ({ ...h, invested: h.invested + amount, value: h.value + amount, updated: date }));
export const shrink = (k: Kid, pid: string, hid: string, amount: number): Kid => mapHolding(k, pid, hid, (h) => {
  const take = Math.min(Math.max(0, amount), h.value), keep = h.value > 0 ? (h.value - take) / h.value : 0;
  return { ...h, invested: h.invested * keep, value: h.value - take };
});

/** Buy / put in: money leaves the Invest jar (a money-out with category 'invest', tagged with the portfolio) and the holding grows. Never more than the Invest jar holds. */
export function putIn(k: Kid, pid: string, hid: string, amount: number, date: string, txnId: string, note: string): PfResult {
  if (!find(k, pid, hid)) return { ok: false, error: 'missing' };
  if (!(amount > 0)) return { ok: false, error: 'amount' };
  if (amount > investLeft(k, date)) return { ok: false, error: 'jar' };
  return { ok: true, kid: mapHolding(grow(k, pid, hid, amount, date), pid, hid, (h) => h, { id: txnId, date, amount, type: 'out', jar: 'invest', cat: 'invest', note }) };
}
/** Take out: value moves back into the Save jar (a direct money-in). Cost basis shrinks in proportion. Never more than that holding is worth. */
export function takeOut(k: Kid, pid: string, hid: string, amount: number, date: string, txnId: string, note: string): PfResult {
  const h = find(k, pid, hid);
  if (!h) return { ok: false, error: 'missing' };
  if (!(amount > 0)) return { ok: false, error: 'amount' };
  if (amount > h.value + 1e-9) return { ok: false, error: 'holding' };
  const keep = h.value > 0 ? (h.value - amount) / h.value : 0;
  return { ok: true, kid: mapHolding(k, pid, hid, (x) => ({ ...x, invested: x.invested * keep, value: x.value - amount, updated: date }), { id: txnId, date, amount, type: 'in', jar: 'save', cat: 'invest', note, direct: true }) };
}
export const updateValue = (k: Kid, pid: string, hid: string, value: number, date: string): Kid => mapHolding(k, pid, hid, (h) => ({ ...h, value: Math.max(0, value), updated: date }));
export const addHolding = (k: Kid, pid: string, h: Holding): Kid => mapPf(k, pid, (p) => ({ ...p, holdings: [...p.holdings, h] }));
export const removeHolding = (k: Kid, pid: string, hid: string): Kid => mapPf(k, pid, (p) => ({ ...p, holdings: p.holdings.filter((h) => h.id !== hid) }));
export const addPortfolio = (k: Kid, p: Portfolio): Kid => ({ ...k, portfolios: [...k.portfolios, p] });
export const editPortfolio = (k: Kid, pid: string, patch: Partial<Omit<Portfolio, 'id' | 'holdings'>>): Kid => mapPf(k, pid, (p) => ({ ...p, ...patch }));
/** Delete a portfolio: only when empty, or after its holdings (and their invest history) move to `moveTo`. The last portfolio stays. */
export function deletePortfolio(k: Kid, pid: string, moveTo?: string): PfResult {
  const p = pfById(k, pid);
  if (!p) return { ok: false, error: 'missing' };
  if (k.portfolios.length < 2) return { ok: false, error: 'last' };
  const dest = moveTo && moveTo !== pid ? pfById(k, moveTo) : undefined;
  if (p.holdings.length && !dest) return { ok: false, error: 'notEmpty' };
  const base = dest ? mapPf(k, dest.id, (d) => ({ ...d, holdings: [...d.holdings, ...p.holdings] })) : k;
  return { ok: true, kid: { ...base, portfolios: base.portfolios.filter((x) => x.id !== pid), txns: dest ? base.txns.map((x) => (x.portfolioId === pid ? { ...x, portfolioId: dest.id } : x)) : base.txns } };
}

/** Projection inputs for one portfolio or for ALL. With auto-invest on, My portfolio gets the whole Invest share and the others only what is put in by hand (0 assumed); with it off, an equal share each; its total is just its own value. */
export function projArgs(k: Kid, macro: Macro, sel: string, date: string): ProjArgs {
  const p = sel === ALL ? undefined : pfById(k, sel), save = Math.max(0, jarStates(k, monthKey(date)).find((j) => j.jar === 'save')?.left ?? 0);
  if (!p) return { start: { save, buckets: bucketValues(holdingsOf(k)) }, allowance: k.allowance, split: k.split, inputs: k.proj, mix: advise(macro, k.horizon, k.quiz).alloc, goalNeeds: k.goals.filter((x) => !x.done).map((x) => x.target - x.saved) };
  return { start: { save: 0, buckets: bucketValues(p.holdings) }, allowance: k.allowance, split: { spend: 0, save: 0, share: 0, invest: k.split.invest }, inputs: k.proj, mix: advise(macro, p.horizon ?? k.horizon, k.quiz).alloc, investShare: k.autoInvest ? (p.id === mainPf(k).id ? 1 : 0) : 1 / Math.max(1, k.portfolios.length) };
}
/** Months until a portfolio reaches its target (0 = there; null = no target, or not within 10 years). */
export function targetEta(k: Kid, p: Portfolio, macro: Macro, date: string): number | null {
  if (!p.target || p.target <= 0) return null;
  return etaMonths(project(projArgs(k, macro, p.id, date)).months.map((m) => m.portfolio), portfolioValue(p.holdings), p.target);
}
/** Whole months from `from` to `to` (both YYYY-MM-DD), never negative. */
export const monthsUntil = (from: string, to: string) => Math.max(0, (+to.slice(0, 4) - +from.slice(0, 4)) * 12 + (+to.slice(5, 7) - +from.slice(5, 7)));

/** One-line kid tip: where the real mix is furthest from the advisor's (≥ 5 points), or all good. `key` is an i18n key; p.b is the bucket id. */
export function mixTip(actual: Alloc, rec: Alloc, empty: boolean): Reason {
  if (empty) return { key: 'pf.tip.start' };
  const d = KINDS.map((b) => ({ b, d: rec[b] - actual[b] })).sort((x, y) => y.d - x.d);
  if (d[0].d >= 5) return { key: 'pf.tip.more.' + d[0].b };
  const last = d[d.length - 1];
  return last.d <= -5 ? { key: 'pf.tip.less.' + last.b } : { key: 'pf.tip.ok' };
}
