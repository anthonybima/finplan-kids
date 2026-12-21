/** Export-neutral report model: the screen tables, the Excel workbook and the PDF all come from this. */
import { fmtMonth, toISO } from './format';
import { translate } from './i18n';
import type { Lang } from './money';
import { ALL, mainPf, pfById } from './portfolio';
import { pfView } from './pfTable';
import { groupByMonth, filterLine, txnView, totalsOf, type Sort, type TxnFilter } from './txns';
import type { CatId, JarId, Kid, Kind } from './types';

export type ColKind = 'text' | 'money' | 'pct' | 'date' | 'month';
export interface Col { label: string; kind: ColKind; w: number; tone?: 'sign' | 'good' | 'bad' }
export type Cell = string | number | null;
export interface RTable { sheet: string; heading?: string; cols: Col[]; rows: Cell[][]; totals?: Cell[]; pdf?: boolean }
export interface Report { lang: Lang; title: string; kid: string; generated: string; meta: string[]; tables: RTable[]; date: string }

const tr = (lang: Lang) => (k: string, p?: Record<string, string | number>) => translate(lang, k, p);
const stamp = (now: Date, lang: Lang) => now.toLocaleString({ en: 'en-GB', id: 'id-ID', zh: 'zh-CN' }[lang], { dateStyle: 'medium', timeStyle: 'short' });
const head = (lang: Lang, title: string, kid: string, now: Date, meta: string[]): Pick<Report, 'lang' | 'title' | 'kid' | 'generated' | 'meta' | 'date'> => ({ lang, title, kid, generated: stamp(now, lang), meta, date: toISO(now) });
const txt = (label: string, w = 14): Col => ({ label, kind: 'text', w });

export function txnReport(kid: Kid, kidName: string, f: TxnFilter, sort: Sort, lang: Lang, now = new Date()): Report {
  const t = tr(lang), v = txnView(kid, f, sort, { cat: (c) => t('cat.' + c), jar: (j) => t('jar.' + j), pf: (id) => { const p = pfById(kid, id); return p ? `${p.emoji} ${p.name}` : ''; }, allow: t('mn.allowRow'), split: t('mn.split') });
  const line = filterLine(f, { q: t('ex.f.q'), month: t('mn.month'), type: t('ex.f.type'), jar: t('ex.f.jar'), cat: t('ex.f.cat'), none: t('ex.noFilter'), month_: (m) => fmtMonth(m, lang), typeL: (x) => t('mn.' + x), jarL: (j: JarId) => t('jar.' + j), catL: (c: CatId) => t('cat.' + c) });
  const main: RTable = {
    sheet: t('sh.txn'), pdf: true,
    cols: [{ label: t('col.date'), kind: 'date', w: 13 }, txt(t('col.desc'), 30), txt(t('col.cat'), 18), txt(t('col.jar'), 12), txt(t('col.pf'), 18), { label: t('col.in'), kind: 'money', w: 14, tone: 'good' }, { label: t('col.out'), kind: 'money', w: 14, tone: 'bad' }, { label: t('col.bal'), kind: 'money', w: 15, tone: 'sign' }],
    rows: v.rows.map((r) => [r.date, r.desc, r.cat, r.jar, r.pf || null, r.in || null, r.out || null, r.bal]),
    totals: [t('common.total'), null, null, null, null, v.totals.in, v.totals.out, v.totals.net],
  };
  const g = groupByMonth(v.list), gt = totalsOf(g);
  const monthly: RTable = {
    sheet: t('sh.monthly'),
    cols: [{ label: t('col.month'), kind: 'month', w: 14 }, { label: t('col.in'), kind: 'money', w: 14, tone: 'good' }, { label: t('col.out'), kind: 'money', w: 14, tone: 'bad' }, { label: t('col.net'), kind: 'money', w: 14, tone: 'sign' }],
    rows: g.map((m) => [m.month, m.in, m.out, m.net]), totals: [t('common.total'), gt.in, gt.out, gt.net],
  };
  return { ...head(lang, t('ex.titleTxn'), kidName, now, [`${t('ex.filters')}: ${line}`]), tables: [main, monthly] };
}

export function pfReport(kid: Kid, kidName: string, sel: string, lang: Lang, now = new Date()): Report {
  const t = tr(lang), date = toISO(now), v = pfView(kid, sel, date, { kind: (k: Kind) => t('bucket.' + k), jar: (j) => t('jar.' + j) });
  const p = sel === ALL ? undefined : pfById(kid, sel), mainName = `${mainPf(kid).emoji} ${mainPf(kid).name}`;
  const money = (label: string, tone?: Col['tone']): Col => ({ label, kind: 'money', w: 15, tone }), pct = (label: string, tone?: Col['tone']): Col => ({ label, kind: 'pct', w: 11, tone });
  const holdings: RTable = {
    sheet: t('sh.holdings'), pdf: true,
    cols: [txt(t('col.pf'), 20), txt(t('col.holding'), 24), txt(t('col.type'), 11), money(t('col.invested')), money(t('col.value')), money(t('col.gain'), 'sign'), pct(t('col.gainPct'), 'sign'), pct(t('col.weight')), { label: t('col.updated'), kind: 'date', w: 13 }],
    rows: v.rows.map((r) => [r.pf, r.name, r.type, r.invested, r.value, r.gain, r.gainPct, r.weight, r.h.updated || null]),
    totals: [t('common.total'), null, null, v.totals.invested, v.totals.value, v.totals.gain, v.totals.gainPct, v.totals.weight, null],
  };
  const portfolios: RTable = {
    sheet: t('sh.portfolios'),
    cols: [txt(t('col.pf'), 22), money(t('col.holdings')), money(t('pf.jars')), money(t('common.total')), money(t('col.invested')), money(t('col.gain'), 'sign'), pct(t('col.gainPct'), 'sign'), money(t('col.target')), pct(t('col.progress'))],
    rows: v.perPf.map((s) => [s.name, s.holdings, s.jars, s.total, s.invested, s.gain, s.gainPct, s.target, s.progress]),
    totals: [t('common.total'), v.totals.value, v.jarsTotal, v.grand, v.totals.invested, v.totals.gain, v.totals.gainPct, null, null],
  };
  const tables = [holdings, portfolios];
  if (v.jars.length) tables.push({ sheet: t('sh.jars'), heading: t('pf.jars'), pdf: true, cols: [txt(t('col.pf'), 22), txt(t('col.jar'), 16), money(t('col.value')), pct(t('col.weight'))], rows: v.jars.map((j) => [mainName, j.label, j.value, j.weight]), totals: [t('common.total'), null, v.jarsTotal, v.grand > 0 ? v.jarsTotal / v.grand : 0] });
  return { ...head(lang, t('ex.titlePf'), kidName, now, [`${t('ex.scope')}: ${p ? `${p.emoji} ${p.name}` : t('pf.all')}`]), tables };
}
