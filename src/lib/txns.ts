import { CATS, type CatId, type JarId, type Txn } from './types';

export interface TxnFilter { q: string; month: string; type: 'all' | 'in' | 'out'; jar: JarId | 'all'; cat: CatId | 'all' }
export const NO_FILTER: TxnFilter = { q: '', month: 'all', type: 'all', jar: 'all', cat: 'all' };
export const isFiltered = (f: TxnFilter) => f.q.trim() !== '' || f.month !== 'all' || f.type !== 'all' || f.jar !== 'all' || f.cat !== 'all';

/** Newest first. `label` gives the translated category name so search finds "snacks" / "jajan" / "零食". */
export function filterTxns(txns: Txn[], f: TxnFilter, label: (c: CatId) => string = (c) => c): Txn[] {
  const q = f.q.trim().toLowerCase();
  return txns
    .filter((x) => (f.month === 'all' || x.date.startsWith(f.month)) && (f.type === 'all' || x.type === f.type) && (f.jar === 'all' || x.jar === f.jar) && (f.cat === 'all' || x.cat === f.cat)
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
