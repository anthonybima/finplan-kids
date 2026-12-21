import { ALL, cashIn, gainOf, gainPct, jarCash, mainPf, pfById, portfolioValue, statsOf, targetPct } from './portfolio';
import { JARS, JAR_EMOJI, KIND_EMOJI, type Holding, type JarId, type Kid, type Kind } from './types';

export interface PfLabels { kind: (k: Kind) => string; jar: (j: JarId) => string }
export interface PfRow { pfId: string; pf: string; h: Holding; name: string; type: string; invested: number; value: number; gain: number; gainPct: number; weight: number }
export interface JarRow { jar: JarId; label: string; value: number; weight: number }
export interface PfSum { id: string; name: string; holdings: number; jars: number; total: number; invested: number; gain: number; gainPct: number; target: number | null; progress: number | null }
/** Fractions (0.052 = 5.2 %), so every table, sheet and PDF formats them the same way. */
export interface PfView { rows: PfRow[]; jars: JarRow[]; jarsTotal: number; totals: { invested: number; value: number; gain: number; gainPct: number; weight: number }; grand: number; perPf: PfSum[] }

/** The one selector for the portfolio table: one portfolio or ALL, with the jars' cash where it counts (My portfolio / all). */
export function pfView(kid: Kid, sel: string, date: string, L: PfLabels): PfView {
  const list = sel === ALL || !pfById(kid, sel) ? kid.portfolios : [pfById(kid, sel)!], scope = list.length === kid.portfolios.length ? ALL : list[0].id;
  const jarsTotal = cashIn(kid, scope, date), main = mainPf(kid), cash = jarCash(kid, date);
  const hv = portfolioValue(list.flatMap((p) => p.holdings)), grand = hv + jarsTotal, w = (v: number) => (grand > 0 ? v / grand : 0);
  const rows = list.flatMap((p) => p.holdings.map((h): PfRow => ({ pfId: p.id, pf: `${p.emoji} ${p.name}`, h, name: `${KIND_EMOJI[h.kind]} ${h.name}`, type: L.kind(h.kind), invested: h.invested, value: h.value, gain: gainOf(h), gainPct: gainPct(h) / 100, weight: w(h.value) })));
  const st = statsOf(list.flatMap((p) => p.holdings));
  const jars: JarRow[] = jarsTotal !== 0 ? JARS.map((j) => ({ jar: j, label: `${JAR_EMOJI[j]} ${L.jar(j)}`, value: cash[j], weight: w(cash[j]) })) : [];
  const perPf = list.map((p): PfSum => { const s = statsOf(p.holdings), j = p.id === main.id && jarsTotal !== 0 ? jarsTotal : 0; return { id: p.id, name: `${p.emoji} ${p.name}`, holdings: s.value, jars: j, total: s.value + j, invested: s.invested, gain: s.gain, gainPct: gainPct(s) / 100, target: p.target ?? null, progress: p.target ? targetPct(p) : null }; });
  return { rows, jars, jarsTotal, totals: { invested: st.invested, value: st.value, gain: st.gain, gainPct: gainPct(st) / 100, weight: w(st.value) }, grand, perPf };
}
