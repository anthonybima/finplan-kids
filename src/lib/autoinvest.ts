import type { Alloc } from './advisor';
import { investLeft, grow, mainPf, pfById, shrink, addHolding } from './portfolio';
import { KINDS, type Holding, type Kid, type Kind, type Txn } from './types';

/** What the pure functions need from the app: Pip's mix, names for new holdings, id maker. */
export interface AutoCtx { mix: Alloc; names: Record<Kind, string>; newId: () => string }
export const AUTO_NOTE = 'Auto-invest from allowance';

/** Whole rupiah by Pip's plan: bonds and stocks rounded down, the remainder goes to cash. */
export function splitByPlan(amount: number, mix: Alloc): Record<Kind, number> {
  const total = Math.max(0, Math.floor(amount)), bonds = Math.floor((total * mix.bonds) / 100), stocks = Math.floor((total * mix.stocks) / 100);
  return { cash: total - bonds - stocks, bonds, stocks };
}
/** Money in that the jar split shares out (not a take-out, not a put-in). */
export const isIncome = (t: Txn) => t.type === 'in' && !t.direct && t.cat !== 'invest';
export const isAuto = (t: Txn) => t.autoFrom !== undefined;
const linked = (k: Kid, incomeId: string) => k.txns.find((t) => t.autoFrom === incomeId && incomeId !== '');
const noAuto = (k: Kid, id: string): Kid => ({ ...k, txns: k.txns.filter((t) => t.id !== id) });

/** THE one place that moves an amount from the Invest jar into My portfolio by plan. Creates missing holdings (reuses the first of each kind). `from` = income txn id, '' for a catch-up. Returns what moved. */
export function investByPlan(k: Kid, amount: number, date: string, from: string, c: AutoCtx): { kid: Kid; moved: number } {
  const want = Math.floor(Math.min(amount, investLeft(k, date)));
  if (!(want > 0)) return { kid: k, moved: 0 };
  const pid = mainPf(k).id, split = splitByPlan(want, c.mix), parts: { h: string; a: number }[] = [];
  let next = k;
  for (const kind of KINDS) {
    const a = split[kind];
    if (a <= 0) continue;
    let h: Holding | undefined = pfById(next, pid)!.holdings.find((x) => x.kind === kind);
    if (!h) { h = { id: c.newId(), name: c.names[kind], kind, invested: 0, value: 0, updated: date, note: '' }; next = addHolding(next, pid, h); }
    next = grow(next, pid, h.id, a, date); parts.push({ h: h.id, a });
  }
  const txn: Txn = { id: c.newId(), date, amount: want, type: 'out', jar: 'invest', cat: 'invest', note: AUTO_NOTE, portfolioId: pid, autoFrom: from, parts };
  return { kid: { ...next, txns: [txn, ...next.txns] }, moved: want };
}
/** The Invest jar's share of one income txn. */
export const investShare = (k: Kid, t: Txn) => Math.round((t.amount * k.split.invest) / 100);

/** Add txns; each new income txn sends its Invest share to My portfolio (when auto-invest is on). */
export function addTxns(k: Kid, txns: Txn[], c: AutoCtx): { kid: Kid; moved: number } {
  let kid: Kid = { ...k, txns: [...txns, ...k.txns] }, moved = 0;
  if (!k.autoInvest) return { kid, moved };
  for (const t of txns.filter(isIncome)) { const r = investByPlan(kid, investShare(kid, t), t.date, t.id, c); kid = r.kid; moved += r.moved; }
  return { kid, moved };
}
/** Take back an auto-invest txn: holdings shrink in proportion (never below 0) and the Invest jar gets the money back. */
export function reverseAuto(k: Kid, auto: Txn): Kid {
  let next = k;
  for (const p of auto.parts ?? []) next = shrink(next, auto.portfolioId ?? mainPf(k).id, p.h, p.a);
  return noAuto(next, auto.id);
}
/** Delete a txn; an income txn takes its auto-invest with it. Returns whether it had one (so an undo can re-create it). */
export function removeTxn(k: Kid, id: string): { kid: Kid; hadAuto: boolean } {
  const a = linked(k, id), base = a ? reverseAuto(k, a) : k;
  return { kid: { ...base, txns: base.txns.filter((t) => t.id !== id) }, hadAuto: !!a };
}
/** Put a deleted txn back (at `at`); if it had an auto-invest, it is made again. */
export function restoreTxn(k: Kid, t: Txn, at: number, hadAuto: boolean, c: AutoCtx): { kid: Kid; moved: number } {
  const txns = [...k.txns]; txns.splice(Math.min(at, txns.length), 0, t);
  const kid = { ...k, txns };
  return hadAuto && isIncome(t) ? investByPlan(kid, investShare(kid, t), t.date, t.id, c) : { kid, moved: 0 };
}
/** Edit a txn: its old auto-invest is reversed and, if it still is income, made again for the new amount (only when it had one: old income is never auto-invested later). */
export function editTxn(k: Kid, t: Txn, c: AutoCtx): { kid: Kid; moved: number } {
  const a = linked(k, t.id), base = a ? reverseAuto(k, a) : k, kid = { ...base, txns: base.txns.map((x) => (x.id === t.id ? t : x)) };
  return a && isIncome(t) ? investByPlan(kid, investShare(kid, t), t.date, t.id, c) : { kid, moved: 0 };
}
/** Catch-up: everything the Invest jar holds this month moves into My portfolio by plan. */
export const catchUp = (k: Kid, date: string, c: AutoCtx) => investByPlan(k, investLeft(k, date), date, '', c);

export const allowanceKey = (month: string) => `allowance:${month}`;
/** The monthly allowance's Invest share goes into My portfolio once per month (txn keyed `allowance:YYYY-MM`). Re-running is safe; a changed allowance / split adjusts that month's txn (capped by the jar, never below 0). Off: what already happened stays; nothing new starts. */
export function syncAllowance(k: Kid, date: string, c: AutoCtx): { kid: Kid; moved: number } {
  const key = allowanceKey(date.slice(0, 7)), have = k.txns.find((t) => t.autoFrom === key), target = Math.max(0, Math.round((k.allowance * k.split.invest) / 100));
  if (!k.autoInvest || (have ? have.amount === target : target <= 0)) return { kid: k, moved: 0 };
  const base = have ? reverseAuto(k, have) : k;
  return investByPlan(base, target, have?.date ?? date, key, c);
}
/** After a merge of two devices' data: if the same month's allowance was invested twice, the extra one is taken back. */
export function dedupeAllowance(k: Kid): Kid {
  const seen = new Set<string>();
  let next = k;
  for (const t of k.txns) {
    if (!t.autoFrom?.startsWith('allowance:')) continue;
    if (seen.has(t.autoFrom)) next = reverseAuto(next, t); else seen.add(t.autoFrom);
  }
  return next;
}
