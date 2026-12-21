import { today } from './format';
import { CATS, type CatId, type JarId, type Txn } from './types';

export interface TxnFilter { q: string; month: string; type: 'all' | 'in' | 'out'; jar: JarId | 'all'; cat: CatId | 'all' }
export const NO_FILTER: TxnFilter = { q: '', month: 'all', type: 'all', jar: 'all', cat: 'all' };
export const isFiltered = (f: TxnFilter) => f.q.trim() !== '' || f.month !== 'all' || f.type !== 'all' || f.jar !== 'all' || f.cat !== 'all';

/** Newest first. `label` gives the translated category name so search finds "snacks" / "jajan" / "零食". */
export function filterTxns(txns: Txn[], f: TxnFilter, label: (c: CatId) => string = (c) => c): Txn[] {
  const q = f.q.trim().toLowerCase();
  return txns
    .filter((x) => (f.month === 'all' || x.date.startsWith(f.month)) && (f.type === 'all' || x.type === f.type) && (f.jar === 'all' || (!x.virtual && x.jar === f.jar)) && (f.cat === 'all' || x.cat === f.cat)
      && (!q || `${x.note} ${label(x.cat)} ${x.cat} ${CATS[x.cat]} ${x.amount} ${x.date}`.toLowerCase().includes(q)))
    .map((x, i) => [x, i] as const)
    .sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : a[1] - b[1]))
    .map(([x]) => x);
}
export interface MonthGroup { month: string; items: Txn[]; in: number; out: number; net: number }
/** Group an already-sorted list by month, with in / out / net totals. */
export function groupByMonth(txns: Txn[]): MonthGroup[] {
  const out: MonthGroup[] = [];
  for (const x of txns) {
    const m = x.date.slice(0, 7);
    let g = out[out.length - 1];
    if (!g || g.month !== m) { g = { month: m, items: [], in: 0, out: 0, net: 0 }; out.push(g); }
    g.items.push(x); if (x.type === 'in') g.in += x.amount; else g.out += x.amount; g.net = g.in - g.out;
  }
  return out;
}
export const monthsOf = (txns: Txn[]) => [...new Set(txns.map((x) => x.date.slice(0, 7)))].sort().reverse();

/** The monthly allowance as read-only money-in rows (1st of each month, from the first month with activity to this month),
 *  because the allowance itself is not a transaction. Uses the current allowance amount for every month. */
export function allowanceRows(kid: { txns: Txn[]; allowance: number }, thisMonth: string): Txn[] {
  if (!(kid.allowance > 0)) return [];
  const first = kid.txns.reduce((m, x) => (x.date.slice(0, 7) < m ? x.date.slice(0, 7) : m), thisMonth), out: Txn[] = [];
  for (let [y, mo] = first.split('-').map(Number); `${y}-${String(mo).padStart(2, '0')}` <= thisMonth; mo === 12 ? (y++, mo = 1) : mo++) {
    const m = `${y}-${String(mo).padStart(2, '0')}`;
    out.push({ id: `allow:${m}`, date: `${m}-01`, amount: kid.allowance, type: 'in', jar: 'save', cat: 'allowance', note: '', virtual: true });
  }
  return out;
}
export const isLocked = (x: Txn) => x.cat === 'invest' || !!x.virtual;

/* ---- table view: the same filtered rows as the list, plus running balance, sorting and totals ---- */
export interface Labels { cat: (c: CatId) => string; jar: (j: JarId) => string; pf: (id?: string) => string; allow?: string; split?: string }
export interface TxnRow { x: Txn; date: string; desc: string; cat: string; jar: string; pf: string; in: number; out: number; bal: number }
export type SortKey = 'date' | 'desc' | 'cat' | 'jar' | 'pf' | 'in' | 'out' | 'bal';
export interface Sort { key: SortKey; dir: 'asc' | 'desc' }
export const DEFAULT_SORT: Sort = { key: 'date', dir: 'desc' };
export interface Totals { in: number; out: number; net: number }
export const totalsOf = (rows: { in: number; out: number }[]): Totals => { const i = rows.reduce((a, r) => a + r.in, 0), o = rows.reduce((a, r) => a + r.out, 0); return { in: i, out: o, net: i - o }; };

/** Balance after each transaction over the WHOLE history (oldest first), so a row's balance does not change with the filters. */
export function balances(all: Txn[]): Map<string, number> {
  const m = new Map<string, number>(); let b = 0;
  for (const x of filterTxns(all, NO_FILTER).reverse()) { b += x.type === 'in' ? x.amount : -x.amount; m.set(x.id, b); }
  return m;
}
const val = (r: TxnRow, k: SortKey): string | number => (k === 'desc' ? r.desc.toLowerCase() : k === 'cat' ? r.cat.toLowerCase() : k === 'jar' ? r.jar.toLowerCase() : k === 'pf' ? r.pf.toLowerCase() : r[k]);
/** Stable sort by one column. Date ascending is the exact reverse of the list order (newest first). */
export function sortRows(rows: TxnRow[], s: Sort): TxnRow[] {
  if (s.key === 'date') return s.dir === 'desc' ? rows : [...rows].reverse();
  const d = s.dir === 'asc' ? 1 : -1;
  return rows.map((r, i) => [r, i] as const).sort((a, b) => { const x = val(a[0], s.key), y = val(b[0], s.key); return (x < y ? -d : x > y ? d : 0) || a[1] - b[1]; }).map(([r]) => r);
}
/** THE selector for Money: filtered list (newest first, for the list view), table rows (sorted) and totals. */
export function txnView(kid: { txns: Txn[]; allowance?: number }, f: TxnFilter, sort: Sort, L: Labels, thisMonth = today().slice(0, 7)): { list: Txn[]; rows: TxnRow[]; totals: Totals } {
  const all = [...kid.txns, ...allowanceRows({ txns: kid.txns, allowance: kid.allowance ?? 0 }, thisMonth)];
  const list = filterTxns(all, f, L.cat), bal = balances(all);
  const rows = list.map((x): TxnRow => ({ x, date: x.date, desc: x.virtual ? (L.allow ?? L.cat(x.cat)) : x.note || L.cat(x.cat), cat: `${CATS[x.cat]} ${L.cat(x.cat)}`, jar: x.virtual ? (L.split ?? '') : L.jar(x.jar), pf: x.cat === 'invest' ? L.pf(x.portfolioId) : '', in: x.type === 'in' ? x.amount : 0, out: x.type === 'out' ? x.amount : 0, bal: bal.get(x.id) ?? 0 }));
  return { list, rows: sortRows(rows, sort), totals: totalsOf(rows) };
}
/** "Search: lego · Month: December 2026 …" for an export header. */
export function filterLine(f: TxnFilter, d: { q: string; month: string; type: string; jar: string; cat: string; none: string; month_: (m: string) => string; typeL: (t: 'in' | 'out') => string; jarL: (j: JarId) => string; catL: (c: CatId) => string }): string {
  const parts = [f.q.trim() && `${d.q}: ${f.q.trim()}`, f.month !== 'all' && `${d.month}: ${d.month_(f.month)}`, f.type !== 'all' && `${d.type}: ${d.typeL(f.type)}`, f.jar !== 'all' && `${d.jar}: ${d.jarL(f.jar)}`, f.cat !== 'all' && `${d.cat}: ${d.catL(f.cat)}`].filter(Boolean);
  return parts.length ? parts.join(' · ') : d.none;
}
