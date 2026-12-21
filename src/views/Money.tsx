import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TxnModal } from '../components/TxnModal';
import { ViewBar } from '../components/ExportBar';
import { TxnTable } from '../components/TxnTable';
import { Button, Card, Chips, H } from '../components/ui';
import { fmtMonth, fmtShort } from '../lib/format';
import { actions, useApp } from '../lib/store';
import { pfById } from '../lib/portfolio';
import { DEFAULT_SORT, NO_FILTER, groupByMonth, isFiltered, monthsOf, txnView, type Sort, type SortKey, type TxnFilter, isLocked } from '../lib/txns';
import { txnReport } from '../lib/reports';
import { usePref } from '../lib/pref';
import { CATS, JARS, JAR_COLOR, JAR_EMOJI, type CatId, type Txn } from '../lib/types';
import { useT } from '../lib/useT';
import Scan from './Scan';

/** The Money tab: a big Scan button on top, then the full history (search, filters, edit, delete with undo). */
export default function Money() {
  const { kid, profile } = useApp(), { t, money, lang } = useT(), [view, setView] = usePref('fpkui:txnView', 'table', ['list', 'table'] as const), [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [scan, setScan] = useState(false), [adding, setAdding] = useState(false), [editing, setEditing] = useState<Txn | null>(null);
  const [f, setF] = useState<TxnFilter>(NO_FILTER), [sure, setSure] = useState<string | null>(null), [undo, setUndo] = useState<{ txn: Txn; at: number; hadAuto: boolean } | null>(null);
  const timers = useRef<{ sure?: number; undo?: number }>({});
  useEffect(() => () => { clearTimeout(timers.current.sure); clearTimeout(timers.current.undo); }, []);
  const label = (c: CatId) => t('cat.' + c);
  const V = useMemo(() => txnView(kid, f, sort, { cat: label, jar: (j) => t('jar.' + j), pf: (id) => { const p = pfById(kid, id); return p ? `${p.emoji} ${p.name}` : ''; }, allow: t('mn.allowRow'), split: t('mn.split') }), [kid.txns, kid.allowance, kid.portfolios, f, sort, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = V.list, onSort = (key: SortKey) => setSort((x) => (x.key === key ? { key, dir: x.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'date' || key === 'in' || key === 'out' || key === 'bal' ? 'desc' : 'asc' }));
  const groups = groupByMonth(list), set = (p: Partial<TxnFilter>) => setF((x) => ({ ...x, ...p }));
  const del = (x: Txn) => {
    if (sure !== x.id) { setSure(x.id); clearTimeout(timers.current.sure); timers.current.sure = window.setTimeout(() => setSure(null), 3000); return; }
    setSure(null); setUndo(actions.removeTxn(x.id));
    clearTimeout(timers.current.undo); timers.current.undo = window.setTimeout(() => setUndo(null), 5000);
  };
  const restore = () => {
    if (!undo) return;
    actions.restoreTxn(undo);
    setUndo(null); clearTimeout(timers.current.undo);
  };
  if (scan) return <div className="stack"><Button kind="ghost" onClick={() => setScan(false)}>← {t('common.back')}</Button><Scan /></div>;
  return (
    <div className="stack">
      <button type="button" className="btn primary big scan-big" onClick={() => setScan(true)}><span aria-hidden>📷</span><b>{t('mn.scan')}</b><small>{t('mn.scan.d')}</small></button>
      <Card>
        <div className="row between"><H>{t('mn.title')}</H><Button onClick={() => setAdding(true)}>＋ {t('common.add')}</Button></div>
        <input type="search" value={f.q} placeholder={t('mn.search')} aria-label={t('mn.search')} onChange={(e) => set({ q: e.target.value })} />
        <div className="filters">
          <Chips value={f.type} onChange={(v) => set({ type: v })} options={[{ v: 'all', label: t('mn.all') }, { v: 'in', label: `💰 ${t('mn.in')}` }, { v: 'out', label: `💸 ${t('mn.out')}` }]} />
          <Chips value={f.jar} onChange={(v) => set({ jar: v })} options={[{ v: 'all', label: t('mn.all') }, ...JARS.map((j) => ({ v: j, label: `${JAR_EMOJI[j]} ${t('jar.' + j)}` }))]} />
          <div className="row sel">
            <select value={f.month} aria-label={t('mn.month')} onChange={(e) => set({ month: e.target.value })}><option value="all">{t('mn.month')}: {t('mn.all')}</option>{monthsOf(kid.txns).map((m) => <option key={m} value={m}>{fmtMonth(m, lang)}</option>)}</select>
            <select value={f.cat} aria-label={t('txn.cat')} onChange={(e) => set({ cat: e.target.value as CatId | 'all' })}><option value="all">{t('txn.cat')}: {t('mn.all')}</option>{(Object.keys(CATS) as CatId[]).map((c) => <option key={c} value={c}>{CATS[c]} {t('cat.' + c)}</option>)}</select>
          </div>
        </div>
        <div className="row between"><small className="muted">{t('mn.count', { n: list.length })}</small>{isFiltered(f) && <Button kind="ghost" onClick={() => setF(NO_FILTER)}>{t('mn.clear')}</Button>}</div>
      </Card>
      <ViewBar view={view} onView={setView} what="Transactions" build={(l) => txnReport(kid, profile.name, f, sort, l)} options={[{ v: 'list', label: t('tv.list') }, { v: 'table', label: t('tv.table') }]} />
      {groups.length === 0 && <Card><p className="muted">{kid.txns.length ? t('mn.none') : t('txn.empty')}</p></Card>}
      {view === 'table' && groups.length > 0 && <Card><TxnTable rows={V.rows} totals={V.totals} sort={sort} onSort={onSort} onEdit={setEditing} onDel={del} sure={sure} /></Card>}
      {view === 'list' && groups.map((g) => (
        <Card key={g.month}>
          <div className="row between"><H>{fmtMonth(g.month, lang)}</H><b className={g.net < 0 ? 'bad' : 'good'}>{t('mn.net')} {g.net < 0 ? '−' : '+'}{money(Math.abs(g.net), true)}</b></div>
          <div className="row month-tot"><span className="good">{t('mn.in')} +{money(g.in, true)}</span><span className="bad">{t('mn.out')} −{money(g.out, true)}</span></div>
          {g.items.map((x) => (
            <div key={x.id} className="txn">
              <button type="button" className="txn-main" disabled={isLocked(x)} title={x.virtual ? t('mn.allowLock') : x.cat === 'invest' ? t(x.autoFrom !== undefined ? 'ai.lock' : 'mn.investLock') : undefined} onClick={() => setEditing(x)} aria-label={`${t('common.edit')}: ${x.note || label(x.cat)}`}>
                <span className="em">{CATS[x.cat]}</span>
                <span className="grow"><b>{x.virtual ? t('mn.allowRow') : x.note || label(x.cat)}</b><small>{x.autoFrom !== undefined && <><span className="jchip auto">{t('ai.chip')}</span> </>}{x.virtual ? <span className="jchip">{t('mn.split')}</span> : <span className="jchip" style={{ background: JAR_COLOR[x.jar] }}>{JAR_EMOJI[x.jar]} {t('jar.' + x.jar)}</span>} {fmtShort(x.date, lang)}{x.cat === 'invest' && pfById(kid, x.portfolioId) && <> · {pfById(kid, x.portfolioId)!.emoji} {pfById(kid, x.portfolioId)!.name}</>}</small></span>
                <span className={x.type === 'in' ? 'good' : 'bad'}>{x.type === 'in' ? '+' : '−'}{money(x.amount)}</span>
              </button>
              {x.cat === 'invest' ? <span className="x" title={t('mn.investLock')} aria-label={t('mn.investLock')}>🔒</span> : <button type="button" className={`x ${sure === x.id ? 'sure' : ''}`} aria-label={sure === x.id ? t('mn.sure') : t('common.delete')} onClick={() => del(x)}>{sure === x.id ? t('mn.sure') : '✕'}</button>}
            </div>
          ))}
        </Card>
      ))}
      {adding && <TxnModal onClose={() => setAdding(false)} />}
      {editing && <TxnModal edit={editing} onClose={() => setEditing(null)} />}
      {undo && createPortal(<div className="undo-bar" role="status"><span>{t('mn.deleted')}</span><button type="button" onClick={restore}>↩ {t('mn.undo')}</button></div>, document.body)}
    </div>
  );
}
