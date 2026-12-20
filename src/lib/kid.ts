import { DEFAULT_SPLIT } from './jars';
import { KINDS, type Holding, type Kid, type ProjInputs } from './types';

export const DEFAULT_PROJ: ProjInputs = { chores: 0, gifts: 0, raise: 5, years: 3, rates: { cash: 4, bonds: 6.5, stocks: 9 } };
export const newKid = (): Kid => ({ allowance: 100000, split: { ...DEFAULT_SPLIT }, txns: [], goals: [], horizon: 'medium', quiz: [null, null, null], holdings: [], proj: { ...DEFAULT_PROJ, rates: { ...DEFAULT_PROJ.rates } } });

const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const holding = (h: Partial<Holding> | null): Holding | null => (h && typeof h.id === 'string' && KINDS.includes(h.kind as never)
  ? { id: h.id, name: String(h.name ?? ''), kind: h.kind!, invested: num(h.invested, 0, 0), value: num(h.value, 0, 0), updated: String(h.updated ?? ''), note: String(h.note ?? '') } : null);

/** Old saved data (before holdings / projection existed) loads with defaults; bad values are repaired. Every load path goes through here. */
export function migrateKid(raw: Partial<Kid> | null | undefined): Kid {
  const base = newKid(), k = { ...base, ...(raw ?? {}) } as Kid, p: Partial<ProjInputs> = (raw?.proj ?? {}) as Partial<ProjInputs>;
  k.holdings = (Array.isArray(raw?.holdings) ? raw!.holdings : []).map(holding).filter((h): h is Holding => !!h);
  k.proj = {
    chores: num(p.chores, base.proj.chores, 0), gifts: num(p.gifts, base.proj.gifts, 0), raise: num(p.raise, base.proj.raise, 0, 100), years: Math.round(num(p.years, base.proj.years, 1, 10)),
    rates: { cash: num(p.rates?.cash, 4, 0, 100), bonds: num(p.rates?.bonds, 6.5, 0, 100), stocks: num(p.rates?.stocks, 9, 0, 100) },
  };
  return k;
}
