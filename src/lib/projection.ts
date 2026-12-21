import type { Alloc } from './advisor';
import { KINDS, type Kind, type ProjInputs, type Split } from './types';

export const MAX_MONTHS = 120;
export interface ProjStart { save: number; buckets: Record<Kind, number> }
export interface ProjArgs {
  start: ProjStart; allowance: number; split: Split; inputs: ProjInputs;
  /** The advisor's recommended mix (%): new Invest money goes into the buckets by this. */
  mix: Alloc;
  /** What-if: extra Rp saved every month. */
  extraSave?: number;
  /** Money still missing for each savings goal (target − saved). */
  goalNeeds?: number[];
  /** Share (0..1) of the Invest jar's monthly money that goes into this projection (several portfolios share it). Default 1. */
  investShare?: number;
}
export interface MonthRow { m: number; income: number; spend: number; save: number; share: number; invest: number; saveBal: number; buckets: Record<Kind, number>; portfolio: number; contributed: number; growth: number; total: number }
export interface YearRow { year: number; saved: number; invested: number; growth: number; total: number; given: number; spent: number }
export interface Projection { months: MonthRow[]; years: YearRow[]; total: number; saved: number; invested: number; growth: number; given: number; spent: number; goalEta: (number | null)[] }

/** Pure month-by-month engine. Income (allowance + chores + gifts/12) rises by `raise`% each year, is split into jars by `split`; Spend is spent, Share is given,
 *  Save accumulates, Invest goes into the buckets by `mix` and every bucket compounds monthly at rate/12. Always runs MAX_MONTHS so goal ETAs can look past the horizon. */
export function project(a: ProjArgs): Projection {
  const { start, allowance, split, inputs, mix } = a, extra = Math.max(0, a.extraSave ?? 0), invShare = Math.max(0, Math.min(1, a.investShare ?? 1));
  let saveBal = start.save, contributed = 0, growth = 0;
  const b: Record<Kind, number> = { ...start.buckets }, startPortfolio = KINDS.reduce((s, k) => s + b[k], 0);
  const months: MonthRow[] = [];
  for (let m = 1; m <= MAX_MONTHS; m++) {
    const f = (1 + inputs.raise / 100) ** Math.floor((m - 1) / 12);
    const income = (allowance + inputs.chores + inputs.gifts / 12) * f;
    const spend = (income * split.spend) / 100, share = (income * split.share) / 100, save = (income * split.save) / 100 + extra, invest = ((income * split.invest) / 100) * invShare;
    for (const k of KINDS) { const g = b[k] * (inputs.rates[k] / 100 / 12); b[k] += g; growth += g; }
    for (const k of KINDS) b[k] += (invest * mix[k]) / 100;
    saveBal += save; contributed += invest;
    const portfolio = KINDS.reduce((s, k) => s + b[k], 0);
    months.push({ m, income, spend, save, share, invest, saveBal, buckets: { ...b }, portfolio, contributed, growth, total: saveBal + portfolio });
  }
  const at = (m: number) => months[Math.max(1, Math.min(MAX_MONTHS, m)) - 1];
  const years: YearRow[] = [];
  for (let y = 1; y <= Math.min(10, Math.floor(MAX_MONTHS / 12)); y++) {
    const r = at(y * 12);
    years.push({ year: y, saved: r.saveBal, invested: startPortfolio + r.contributed, growth: r.growth, total: r.total, given: months.slice(0, y * 12).reduce((s, x) => s + x.share, 0), spent: months.slice(0, y * 12).reduce((s, x) => s + x.spend, 0) });
  }
  const end = at(inputs.years * 12);
  const goalEta = (a.goalNeeds ?? []).map((need) => (need <= 0 ? 0 : (months.find((x) => x.saveBal - start.save >= need)?.m ?? null)));
  return { months, years: years.slice(0, inputs.years), total: end.total, saved: end.saveBal, invested: startPortfolio + end.contributed, growth: end.growth, given: years[inputs.years - 1]?.given ?? 0, spent: years[inputs.years - 1]?.spent ?? 0, goalEta };
}

/** First month (1-based) the series reaches `target`; 0 when it already has; null when it never does within MAX_MONTHS. */
export const etaMonths = (series: number[], start: number, target: number): number | null => (start >= target ? 0 : (series.findIndex((v) => v >= target) + 1) || null);
