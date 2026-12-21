import { fmtShort } from '../lib/format';
import { isLocked, type Sort, type SortKey, type TxnRow, type Totals } from '../lib/txns';
import { useT } from '../lib/useT';
import { JAR_COLOR } from '../lib/types';

const COLS: { k: SortKey; label: string; num?: boolean }[] = [
  { k: 'date', label: 'col.date' }, { k: 'desc', label: 'col.desc' }, { k: 'cat', label: 'col.cat' }, { k: 'jar', label: 'col.jar' }, { k: 'pf', label: 'col.pf' },
  { k: 'in', label: 'col.in', num: true }, { k: 'out', label: 'col.out', num: true }, { k: 'bal', label: 'col.bal', num: true },
];
/** The Money history as a table: sticky header + first column, sortable headers, tap a row to edit, totals footer. */
export function TxnTable({ rows, totals, sort, onSort, onEdit, onDel, sure }: { rows: TxnRow[]; totals: Totals; sort: Sort; onSort: (k: SortKey) => void; onEdit: (x: TxnRow['x']) => void; onDel: (x: TxnRow['x']) => void; sure: string | null }) {
  const { t, money, lang } = useT();
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead><tr>
          {COLS.map((c) => <th key={c.k} className={c.num ? 'num' : ''} aria-sort={sort.key === c.k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
            <button type="button" aria-label={t('tbl.sort', { c: t(c.label) })} onClick={() => onSort(c.k)}>{t(c.label)}<span aria-hidden>{sort.key === c.k ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span></button></th>)}
          <th aria-label={t('common.delete')} />
        </tr></thead>
        <tbody>
          {rows.map((r) => {
            const x = r.x, locked = isLocked(x);
            return (
              <tr key={x.id} className={locked ? 'locked' : 'clk'} tabIndex={locked ? undefined : 0} title={locked ? t(x.virtual ? 'mn.allowLock' : x.autoFrom !== undefined ? 'ai.lock' : 'mn.investLock') : undefined}
                onClick={locked ? undefined : () => onEdit(x)} onKeyDown={locked ? undefined : (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onEdit(x); }}>
                <td>{fmtShort(r.date, lang)}</td>
                <td className="wrap">{x.autoFrom !== undefined && <span className="jchip auto">{t('ai.chip')} </span>}{r.desc}</td>
                <td>{r.cat}</td>
                <td><span className="jchip" style={{ background: JAR_COLOR[x.jar] }}>{r.jar}</span></td>
                <td>{r.pf}</td>
                <td className="num good">{r.in ? money(r.in) : ''}</td>
                <td className="num bad">{r.out ? money(r.out) : ''}</td>
                <td className={`num ${r.bal < 0 ? 'bad' : ''}`}>{money(r.bal)}</td>
                <td className="act" onClick={(e) => e.stopPropagation()}>
                  {locked ? <span aria-label={t('mn.investLock')}>🔒</span> : <button type="button" className={`x ${sure === x.id ? 'sure' : ''}`} aria-label={sure === x.id ? t('mn.sure') : t('common.delete')} onClick={() => onDel(x)}>{sure === x.id ? t('mn.sure') : '✕'}</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr>
          <td colSpan={5}>{t('common.total')}</td>
          <td className="num good">{money(totals.in)}</td><td className="num bad">{money(totals.out)}</td>
          <td className={`num ${totals.net < 0 ? 'bad' : 'good'}`}>{t('mn.net')} {totals.net < 0 ? '−' : '+'}{money(Math.abs(totals.net))}</td><td />
        </tr></tfoot>
      </table>
    </div>
  );
}
