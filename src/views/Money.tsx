import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TxnModal } from '../components/TxnModal';
import { Button, Card, Chips, H } from '../components/ui';
import { fmtMonth, fmtShort } from '../lib/format';
import { actions, useApp } from '../lib/store';
import { pfById } from '../lib/portfolio';
import { NO_FILTER, filterTxns, groupByMonth, isFiltered, monthsOf, type TxnFilter } from '../lib/txns';
import { CATS, JARS, JAR_COLOR, JAR_EMOJI, type CatId, type Txn } from '../lib/types';
import { useT } from '../lib/useT';
import Scan from './Scan';

/** The Money tab: a big Scan button on top, then the full history (search, filters, edit, delete with undo). */
export default function Money() {
  const { kid } = useApp(), { t, money, lang } = useT();
  const [scan, setScan] = useState(false), [adding, setAdding] = useState(false), [editing, setEditing] = useState<Txn | null>(null);
  const [f, setF] = useState<TxnFilter>(NO_FILTER), [sure, setSure] = useState<string | null>(null), [undo, setUndo] = useState<{ txn: Txn; at: number } | null>(null);
  const timers = useRef<{ sure?: number; undo?: number }>({});
  useEffect(() => () => { clearTimeout(timers.current.sure); clearTimeout(timers.current.undo); }, []);
  const label = (c: CatId) => t('cat.' + c);
  const list = useMemo(() => filterTxns(kid.txns, f, label), [kid.txns, f, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = groupByMonth(list), set = (p: Partial<TxnFilter>) => setF((x) => ({ ...x, ...p }));
  const del = (x: Txn) => {
    if (sure !== x.id) { setSure(x.id); clearTimeout(timers.current.sure); timers.current.sure = window.setTimeout(() => setSure(null), 3000); return; }
    const at = kid.txns.findIndex((y) => y.id === x.id);
    setSure(null); setUndo({ txn: x, at });
    actions.setKid((k) => ({ ...k, txns: k.txns.filter((y) => y.id !== x.id) }));
    clearTimeout(timers.current.undo); timers.current.undo = window.setTimeout(() => setUndo(null), 5000);
  };
  const restore = () => {
    if (!undo) return;
    const { txn, at } = undo;
    actions.setKid((k) => { const a = [...k.txns]; a.splice(Math.min(at, a.length), 0, txn); return { ...k, txns: a }; });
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
      {groups.length === 0 && <Card><p className="muted">{kid.txns.length ? t('mn.none') : t('txn.empty')}</p></Card>}
      {groups.map((g) => (
        <Card key={g.month}>
          <div className="row between"><H>{fmtMonth(g.month, lang)}</H><b className={g.net < 0 ? 'bad' : 'good'}>{t('mn.net')} {g.net < 0 ? '−' : '+'}{money(Math.abs(g.net), true)}</b></div>
          <div className="row month-tot"><span className="good">{t('mn.in')} +{money(g.in, true)}</span><span className="bad">{t('mn.out')} −{money(g.out, true)}</span></div>
          {g.items.map((x) => (
            <div key={x.id} className="txn">
              <button type="button" className="txn-main" disabled={x.cat === 'invest'} title={x.cat === 'invest' ? t('mn.investLock') : undefined} onClick={() => setEditing(x)} aria-label={`${t('common.edit')}: ${x.note || label(x.cat)}`}>
                <span className="em">{CATS[x.cat]}</span>
                <span className="grow"><b>{x.note || label(x.cat)}</b><small><span className="jchip" style={{ background: JAR_COLOR[x.jar] }}>{JAR_EMOJI[x.jar]} {t('jar.' + x.jar)}</span> {fmtShort(x.date, lang)}{x.cat === 'invest' && pfById(kid, x.portfolioId) && <> · {pfById(kid, x.portfolioId)!.emoji} {pfById(kid, x.portfolioId)!.name}</>}</small></span>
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
