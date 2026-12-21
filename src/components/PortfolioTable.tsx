import { fmtPct, fmtShort, today } from '../lib/format';
import { pfView } from '../lib/pfTable';
import { useApp } from '../lib/store';
import { JAR_COLOR, KIND_COLOR } from '../lib/types';
import { mainPf } from '../lib/portfolio';
import { useT } from '../lib/useT';

const COLS = ['col.pf', 'col.holding', 'col.type', 'col.invested', 'col.value', 'col.gain', 'col.gainPct', 'col.weight', 'col.updated'];
const NUM = new Set([3, 4, 5, 6, 7]);
/** Holdings of one portfolio (or all) as a table; the jars' cash sits in its own section where it counts. Gain green, loss red. */
export function PortfolioTable({ sel }: { sel: string }) {
  const { kid } = useApp(), { t, money, lang } = useT();
  const v = pfView(kid, sel, today(), { kind: (k) => t('bucket.' + k), jar: (j) => t('jar.' + j) }), main = mainPf(kid), cls = (n: number) => (n > 0 ? 'good' : n < 0 ? 'bad' : '');
  const sgn = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
  const sgnP = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtPct(Math.abs(n), lang);
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead><tr>{COLS.map((c, i) => <th key={c} className={NUM.has(i) ? 'num' : ''}>{t(c)}</th>)}</tr></thead>
        <tbody>
          {v.rows.map((r) => (
            <tr key={r.h.id}>
              <td>{r.pf}</td><td className="wrap">{r.name}</td><td><span className="jchip" style={{ background: KIND_COLOR[r.h.kind] }}>{r.type}</span></td>
              <td className="num">{money(r.invested)}</td><td className="num">{money(r.value)}</td>
              <td className={`num ${cls(r.gain)}`}>{sgn(r.gain)}</td><td className={`num ${cls(r.gain)}`}>{sgnP(r.gainPct)}</td>
              <td className="num">{fmtPct(r.weight, lang)}</td><td>{r.h.updated ? fmtShort(r.h.updated, lang) : ''}</td>
            </tr>
          ))}
          {v.rows.length === 0 && <tr><td colSpan={9} className="muted wrap">{t('pf.empty')}</td></tr>}
          {v.jars.length > 0 && <tr className="sect"><td colSpan={9}>🫙 {t('pf.jars')}</td></tr>}
          {v.jars.map((j) => (
            <tr key={j.jar}>
              <td>{main.emoji} {main.name}</td><td>{j.label}</td><td><span className="jchip" style={{ background: JAR_COLOR[j.jar] }}>{t('bucket.cash')}</span></td>
              <td className="num" /><td className={`num ${j.value < 0 ? 'bad' : ''}`}>{money(j.value)}</td><td className="num" /><td className="num" /><td className="num">{fmtPct(j.weight, lang)}</td><td />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={3}>{t('common.total')}</td><td className="num">{money(v.totals.invested)}</td><td className="num">{money(v.totals.value)}</td>
            <td className={`num ${cls(v.totals.gain)}`}>{sgn(v.totals.gain)}</td><td className={`num ${cls(v.totals.gain)}`}>{sgnP(v.totals.gainPct)}</td><td className="num">{fmtPct(v.totals.weight, lang)}</td><td /></tr>
          {v.jars.length > 0 && <tr><td colSpan={3}>{t('tbl.totalJars')}</td><td /><td className="num">{money(v.grand)}</td><td colSpan={4} /></tr>}
        </tfoot>
      </table>
    </div>
  );
}
