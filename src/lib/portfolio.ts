import { normalise, type Alloc, type Reason } from './advisor';
import { monthKey } from './format';
import { jarStates } from './jars';
import { KINDS, type Holding, type Kid, type Kind, type Txn } from './types';

export type PfError = 'amount' | 'jar' | 'holding' | 'missing';
export type PfResult = { ok: true; kid: Kid } | { ok: false; error: PfError };

export const investLeft = (k: Kid, date: string) => jarStates(k, monthKey(date)).find((j) => j.jar === 'invest')?.left ?? 0;
export const gainOf = (h: Pick<Holding, 'invested' | 'value'>) => h.value - h.invested;
export const gainPct = (h: Pick<Holding, 'invested' | 'value'>) => (h.invested > 0 ? ((h.value - h.invested) / h.invested) * 100 : 0);
export const sumBy = (hs: Holding[], f: (h: Holding) => number) => hs.reduce((a, h) => a + f(h), 0);
export const portfolioValue = (hs: Holding[]) => sumBy(hs, (h) => h.value);
export const bucketValues = (hs: Holding[]): Record<Kind, number> => ({ cash: sumBy(hs.filter((h) => h.kind === 'cash'), (h) => h.value), bonds: sumBy(hs.filter((h) => h.kind === 'bonds'), (h) => h.value), stocks: sumBy(hs.filter((h) => h.kind === 'stocks'), (h) => h.value) });
/** The mix of what the kid holds, in % (sums to 100; all zero when nothing is held). */
export const mixOf = (hs: Holding[]): Alloc => (portfolioValue(hs) > 0 ? normalise(bucketValues(hs)) : { cash: 0, bonds: 0, stocks: 0 });

const patch = (k: Kid, id: string, f: (h: Holding) => Holding, txn: Txn): Kid => ({ ...k, holdings: k.holdings.map((h) => (h.id === id ? f(h) : h)), txns: [txn, ...k.txns] });

/** Buy / put in: money leaves the Invest jar (a money-out with category 'invest') and the holding grows. Never more than the Invest jar holds. */
export function putIn(k: Kid, id: string, amount: number, date: string, txnId: string, note: string): PfResult {
  if (!k.holdings.some((h) => h.id === id)) return { ok: false, error: 'missing' };
  if (!(amount > 0)) return { ok: false, error: 'amount' };
  if (amount > investLeft(k, date)) return { ok: false, error: 'jar' };
  return { ok: true, kid: patch(k, id, (h) => ({ ...h, invested: h.invested + amount, value: h.value + amount, updated: date }), { id: txnId, date, amount, type: 'out', jar: 'invest', cat: 'invest', note }) };
}
/** Take out: value moves back into the Save jar (a direct money-in). Cost basis shrinks in proportion. Never more than the holding is worth. */
export function takeOut(k: Kid, id: string, amount: number, date: string, txnId: string, note: string): PfResult {
  const h = k.holdings.find((x) => x.id === id);
  if (!h) return { ok: false, error: 'missing' };
  if (!(amount > 0)) return { ok: false, error: 'amount' };
  if (amount > h.value + 1e-9) return { ok: false, error: 'holding' };
  const keep = h.value > 0 ? (h.value - amount) / h.value : 0;
  return { ok: true, kid: patch(k, id, (x) => ({ ...x, invested: x.invested * keep, value: x.value - amount, updated: date }), { id: txnId, date, amount, type: 'in', jar: 'save', cat: 'invest', note, direct: true }) };
}
export const updateValue = (k: Kid, id: string, value: number, date: string): Kid => ({ ...k, holdings: k.holdings.map((h) => (h.id === id ? { ...h, value: Math.max(0, value), updated: date } : h)) });

/** One-line kid tip: where the real mix is furthest from the advisor's (≥ 5 points), or all good. `key` is an i18n key; p.b is the bucket id. */
export function mixTip(actual: Alloc, rec: Alloc, empty: boolean): Reason {
  if (empty) return { key: 'pf.tip.start' };
  const d = KINDS.map((b) => ({ b, d: rec[b] - actual[b] })).sort((x, y) => y.d - x.d);
  if (d[0].d >= 5) return { key: 'pf.tip.more.' + d[0].b };
  const last = d[d.length - 1];
  return last.d <= -5 ? { key: 'pf.tip.less.' + last.b } : { key: 'pf.tip.ok' };
}
