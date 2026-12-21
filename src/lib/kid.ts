import { DEFAULT_SPLIT } from './jars';
import { KINDS, type Holding, type Horizon, type Kid, type Portfolio, type ProjInputs } from './types';

export const DEFAULT_PROJ: ProjInputs = { chores: 0, gifts: 0, raise: 5, years: 3, rates: { cash: 4, bonds: 6.5, stocks: 9 } };
export const MAIN_PF = 'main';
export const newPortfolio = (id: string, name: string, emoji = '💼'): Portfolio => ({ id, name, emoji, holdings: [] });
export const newKid = (): Kid => ({ allowance: 100000, split: { ...DEFAULT_SPLIT }, txns: [], goals: [], horizon: 'medium', quiz: [null, null, null], portfolios: [newPortfolio(MAIN_PF, 'My portfolio')], proj: { ...DEFAULT_PROJ, rates: { ...DEFAULT_PROJ.rates } }, autoInvest: true });

const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const holding = (h: Partial<Holding> | null): Holding | null => (h && typeof h.id === 'string' && KINDS.includes(h.kind as never)
  ? { id: h.id, name: String(h.name ?? ''), kind: h.kind!, invested: num(h.invested, 0, 0), value: num(h.value, 0, 0), updated: String(h.updated ?? ''), note: String(h.note ?? '') } : null);

const HORIZONS: Horizon[] = ['short', 'medium', 'long'];
const portfolio = (p: Partial<Portfolio> | null): Portfolio | null => {
  if (!p || typeof p.id !== 'string') return null;
  const o: Portfolio = { id: p.id, name: String(p.name ?? '').slice(0, 40) || 'Portfolio', emoji: String(p.emoji || '💼'), holdings: (Array.isArray(p.holdings) ? p.holdings : []).map(holding).filter((h): h is Holding => !!h) };
  if (num(p.target, 0, 0) > 0) o.target = p.target;
  if (typeof p.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.targetDate)) o.targetDate = p.targetDate;
  if (HORIZONS.includes(p.horizon as Horizon)) o.horizon = p.horizon;
  return o;
};

/** Old saved data (before holdings / projection existed) loads with defaults; bad values are repaired. Every load path goes through here. */
export function migrateKid(raw: Partial<Kid> | null | undefined): Kid {
  const base = newKid(), k = { ...base, ...(raw ?? {}) } as Kid, p: Partial<ProjInputs> = (raw?.proj ?? {}) as Partial<ProjInputs>;
  const old = raw as { holdings?: Holding[] } | null | undefined, saved = (Array.isArray(raw?.portfolios) ? raw!.portfolios : []).map(portfolio).filter((x): x is Portfolio => !!x);
  // Before multi-portfolio: one flat holdings list → ONE portfolio (ids kept, so invest txns still link).
  k.portfolios = saved.length ? saved : [{ ...newPortfolio(MAIN_PF, 'My portfolio'), holdings: (Array.isArray(old?.holdings) ? old!.holdings : []).map(holding).filter((h): h is Holding => !!h) }];
  if (!Array.isArray(raw?.portfolios)) k.txns = (Array.isArray(k.txns) ? k.txns : []).map((x) => (x.cat === 'invest' && !x.portfolioId ? { ...x, portfolioId: k.portfolios[0].id } : x));
  delete (k as { holdings?: unknown }).holdings;
  k.autoInvest = typeof raw?.autoInvest === 'boolean' ? raw.autoInvest : true; // old data: on from now on, never applied to old income
  k.proj = {
    chores: num(p.chores, base.proj.chores, 0), gifts: num(p.gifts, base.proj.gifts, 0), raise: num(p.raise, base.proj.raise, 0, 100), years: Math.round(num(p.years, base.proj.years, 1, 10)),
    rates: { cash: num(p.rates?.cash, 4, 0, 100), bonds: num(p.rates?.bonds, 6.5, 0, 100), stocks: num(p.rates?.stocks, 9, 0, 100) },
  };
  return k;
}
