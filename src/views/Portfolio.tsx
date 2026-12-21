import { useEffect, useState } from 'react';
import { Mascot, type Mood } from '../components/Mascot';
import { Bar, Button, Card, Chips, Field, H, Modal, Money, NumInput } from '../components/ui';
import { etaLine } from '../lib/eta';
import { uid as newId } from '../lib/store';
import { advise } from '../lib/advisor';
import { newPortfolio } from '../lib/kid';
import { fmtShort, today } from '../lib/format';
import { fx } from '../lib/fx';
import { AutoToggle, CatchUp } from '../components/AutoInvest';
import { ViewBar } from '../components/ExportBar';
import { PortfolioTable } from '../components/PortfolioTable';
import { pfReport } from '../lib/reports';
import { usePref } from '../lib/pref';
import { ALL, cashIn, jarCash, mainPf, addHolding, addPortfolio, deletePortfolio, editPortfolio, gainOf, gainPct, holdingsOf, investLeft, mixOf, mixTip, monthsUntil, pfById, putIn, removeHolding, statsOf, takeOut, targetEta, targetPct, updateValue, type PfError } from '../lib/portfolio';
import { actions, uid, useApp } from '../lib/store';
import { JARS, JAR_EMOJI, KINDS, KIND_COLOR, KIND_EMOJI, PF_EMOJIS, type Holding, type Horizon, type Kind, type Portfolio as Pf } from '../lib/types';
import { useT } from '../lib/useT';

const moodOf = (gain: number): Mood => (gain > 0 ? 'celebrate' : gain < 0 ? 'worried' : 'happy');
/** "Up Rp 50.000 (5%)" / "Down …" / "No change", green or red. */
function Gain({ h }: { h: Pick<Holding, 'invested' | 'value'> }) {
  const { t, money } = useT(), g = gainOf(h), p = gainPct(h).toFixed(1).replace(/\.0$/, '');
  return g === 0 ? <small className="muted">{t('pf.flat')}</small> : <b className={g > 0 ? 'good' : 'bad'}>{g > 0 ? '▲ ' : '▼ '}{t(g > 0 ? 'pf.up' : 'pf.down', { a: money(Math.abs(g), true), p: g > 0 ? p : p.replace('-', '') })}</b>;
}

type Modal_ = { kind: 'add'; preset?: Kind } | { kind: 'in' | 'out' | 'upd'; id: string } | { kind: 'manage'; id?: string } | null;

/** Mascot + title + value + gain for any scope (all portfolios or one). */
function Head({ title, hs, jars = 0, children }: { title: React.ReactNode; hs: Holding[]; jars?: number; children?: React.ReactNode }) {
  const { t, money } = useT(), st = statsOf(hs);
  return (
    <div className="row"><Mascot mood={moodOf(st.gain)} size={72} /><div className="grow"><div className="row between"><H>{title}</H>{children}</div>
      <div className="label">{t('pf.value')}</div><div className="big-money"><Money n={st.value + jars} /></div>
      {jars !== 0 && <small className="muted">{t('pf.split', { a: money(st.value, true), b: money(jars, true) })}</small>}
      <div className="label">{t('pf.gain')}</div><Gain h={st} /></div></div>
  );
}
/** The jars as cash inside My portfolio (read-only). */
function JarsCard() {
  const { kid } = useApp(), { t, money } = useT(), c = jarCash(kid, today());
  return (
    <Card>
      <H>🫙 {t('pf.jars')}</H>
      <p className="muted">{t('pf.jars.d')}</p>
      {JARS.map((j) => <div key={j} className="row between"><b>{JAR_EMOJI[j]} {t('jar.' + j)}</b><span>{money(c[j])}</span></div>)}
    </Card>
  );
}
/** Real mix vs the advisor's plan, plus the one-line tip. */
function Mix({ hs, rec, jars = 0 }: { hs: Holding[]; rec: ReturnType<typeof advise>['alloc']; jars?: number }) {
  const { t, theme, money } = useT(), mine = mixOf(hs), tip = mixTip(mine, rec, statsOf(hs).value <= 0);
  return (
    <>
      <H>{t('pf.mixInv', { m: theme.mascotName })}</H>
      {KINDS.map((k) => (
        <div key={k} className="mixrow"><div className="row between"><b>{KIND_EMOJI[k]} {t('bucket.' + k)}</b><small>{t('pf.mine')} {mine[k]}% · {t('pf.plan')} {rec[k]}%</small></div>
          <Bar pct={mine[k] / 100} color={KIND_COLOR[k]} /><Bar pct={rec[k] / 100} color={KIND_COLOR[k] + '66'} /></div>
      ))}
      {jars > 0 && <div className="mixrow"><small className="muted">{t('pf.mixJars', { a: money(jars, true) })}</small><Bar pct={jars / (jars + statsOf(hs).value)} color="#9aa0a6" /></div>}
      <p className="note">💡 {t(tip.key, { m: theme.mascotName })}</p>
    </>
  );
}

export default function Portfolio() {
  const { kid, g, isParent, profile } = useApp(), { t, money, lang } = useT(), [view, setView] = usePref('fpkui:pfView', 'cards', ['cards', 'table'] as const), [selId, setSel] = useState(ALL), [modal, setModal] = useState<Modal_>(null);
  const pf = pfById(kid, selId), hs = holdingsOf(kid, pf ? selId : ALL), sel = pf ? selId : ALL, horizon = pf?.horizon ?? kid.horizon, rec = advise(g.macro, horizon, kid.quiz).alloc;
  const target = modal && (modal.kind === 'in' || modal.kind === 'out' || modal.kind === 'upd') ? hs.find((h) => h.id === modal.id) : undefined;
  const eta = pf?.target ? targetEta(kid, pf, g.macro, today()) : null, left = pf?.targetDate ? monthsUntil(today(), pf.targetDate) : null;
  const total = statsOf(holdingsOf(kid)), home = !pf || pf.id === mainPf(kid).id, jars = cashIn(kid, sel, today());
  return (
    <>
      <div className="pf-snap" role="tablist" aria-label={t('pf.title')}>
        <PfCard on={sel === ALL} onClick={() => setSel(ALL)} emoji="📊" name={t('pf.all')} hs={holdingsOf(kid)} extra={cashIn(kid, ALL, today())} sub={t('pf.count', { n: kid.portfolios.length })} />
        {kid.portfolios.map((p) => <PfCard key={p.id} on={sel === p.id} onClick={() => setSel(p.id)} emoji={p.emoji} name={p.name} hs={p.holdings} extra={cashIn(kid, p.id, today())} pf={p} />)}
        <button type="button" className="pf-card pf-new" onClick={() => setModal({ kind: 'manage' })}><span className="pf-plus" aria-hidden>＋</span><b>{t('pf.new')}</b></button>
      </div>
      <ViewBar view={view} onView={setView} what="Portfolio" build={(l) => pfReport(kid, profile.name, sel, l)} options={[{ v: 'cards', label: t('tv.cards') }, { v: 'table', label: t('tv.table') }]}>
        {view === 'table' && pf && <div className="row"><Button kind="ghost" onClick={() => setModal({ kind: 'add' })}>＋ {t('common.add')}</Button><Button kind="ghost" onClick={() => setModal({ kind: 'manage', id: pf.id })}>⚙️ {t('pf.manage')}</Button></div>}
      </ViewBar>
      {view === 'table' ? <Card><PortfolioTable sel={sel} /><p className="note">👪 {t('adv.disclaimer')}</p></Card> : !pf ? (
        <Card>
          <Head title={t('pf.combined')} hs={holdingsOf(kid)} jars={jars} />
          <Mix hs={holdingsOf(kid)} rec={rec} jars={jars} />
          {total.value > 0 || kid.portfolios.length > 1 ? <p className="muted">{t('pf.pick')}</p> : null}
        </Card>
      ) : (
        <>
          <Card>
            <Head title={`${pf.emoji} ${pf.name}`} hs={pf.holdings} jars={jars}><Button kind="ghost" onClick={() => setModal({ kind: 'manage', id: pf.id })}>⚙️ {t('pf.manage')}</Button></Head>
            <H>🎯 {t('pf.target')}</H>
            {pf.target ? (
              <>
                <div className="row between"><b>{t('pf.progress', { p: Math.round(targetPct(pf) * 100), t: money(pf.target, true) })}</b>{pf.targetDate && <small>{fmtShort(pf.targetDate, lang)}</small>}</div>
                <Bar pct={targetPct(pf)} color="var(--accent2)" />
                <p className="eta"><b>{etaLine(t, eta, `${pf.emoji} ${pf.name}`, true)}</b></p>
                {left != null && eta !== 0 && <small className={eta != null && eta <= left ? 'good' : 'bad'}>{t(eta != null && eta <= left ? 'pf.onTrack' : 'pf.behind', { d: fmtShort(pf.targetDate!, lang) })}</small>}
              </>
            ) : <p className="muted">{t('pf.noTarget')}</p>}
          </Card>
          <Card><Mix hs={pf.holdings} rec={rec} jars={jars} /></Card>
          <Card>
            <div className="row between"><H>{t('pf.holdings')}</H><Button onClick={() => setModal({ kind: 'add' })}>＋ {t('common.add')}</Button></div>
            {pf.holdings.length === 0 && (
              <><p className="muted">{t('pf.empty')}</p>
                <div className="chips">{KINDS.map((k) => <button key={k} type="button" className="chip" onClick={() => setModal({ kind: 'add', preset: k })}>{KIND_EMOJI[k]} {t('pf.ex.' + k)}</button>)}</div></>
            )}
            {pf.holdings.map((h) => (
              <div key={h.id} className="holding">
                <div className="row between"><b>{KIND_EMOJI[h.kind]} {h.name}</b><span className="jchip" style={{ background: KIND_COLOR[h.kind] }}>{t('bucket.' + h.kind)}</span></div>
                {h.note && <small className="muted">{h.note}</small>}
                <div className="row between"><small>{t('pf.invested')} {money(h.invested, true)}</small><b>{t('pf.worth')} {money(h.value, true)}</b></div>
                <div className="row between"><Gain h={h} />{h.updated && <small className="muted">{t('pf.updated', { d: fmtShort(h.updated, lang) })}</small>}</div>
                <div className="row">
                  <Button onClick={() => setModal({ kind: 'in', id: h.id })}>{t('pf.putIn')}</Button>
                  <Button kind="ghost" disabled={h.value <= 0} onClick={() => setModal({ kind: 'out', id: h.id })}>{t('pf.takeOut')}</Button>
                  {isParent ? <Button kind="ghost" onClick={() => setModal({ kind: 'upd', id: h.id })}>{t('pf.update')}</Button> : <small className="muted">{t('common.parentOnly')}</small>}
                  {h.value <= 0 && <Button kind="ghost" onClick={() => actions.setKid((k) => removeHolding(k, pf.id, h.id))}>{t('pf.remove')}</Button>}
                </div>
              </div>
            ))}
            <p className="note">👪 {t('adv.disclaimer')}</p>
          </Card>
        </>
      )}
      {home && <><CatchUp /><Card><AutoToggle /></Card></>}
      {home && jars !== 0 && view === 'cards' && <JarsCard />}
      {modal?.kind === 'add' && pf && <AddModal pid={pf.id} preset={modal.preset} onClose={() => setModal(null)} />}
      {modal?.kind === 'manage' && <ManageModal pf={pfById(kid, modal.id)} onClose={() => setModal(null)} onSaved={setSel} />}
      {pf && target && modal && (modal.kind === 'upd' ? <UpdateModal pid={pf.id} h={target} onClose={() => setModal(null)} /> : (modal.kind === 'in' || modal.kind === 'out') && <MoveModal pid={pf.id} h={target} mode={modal.kind} onClose={() => setModal(null)} />)}
    </>
  );
}

/** One card of the horizontal switcher: name, emoji, value, gain %, progress to target. */
function PfCard({ on, onClick, emoji, name, hs, extra = 0, pf, sub }: { on: boolean; onClick: () => void; emoji: string; name: string; hs: Holding[]; extra?: number; pf?: Pf; sub?: string }) {
  const { money } = useT(), st = statsOf(hs), p = gainPct(st);
  return (
    <button type="button" role="tab" aria-selected={on} className={`pf-card ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="pf-top"><span className="pf-em" aria-hidden>{emoji}</span><b className="pf-name">{name}</b></span>
      <span className="pf-val">{money(st.value + extra, true)}</span>
      <span className={st.gain === 0 ? 'muted' : st.gain > 0 ? 'good' : 'bad'}>{st.gain > 0 ? '▲ ' : st.gain < 0 ? '▼ ' : ''}{Math.abs(p).toFixed(1).replace(/\.0$/, '')}%</span>
      {pf?.target ? <Bar pct={targetPct(pf)} color="var(--accent2)" /> : sub ? <small>{sub}</small> : <small>&nbsp;</small>}
    </button>
  );
}

/** Create or edit a portfolio (name, emoji, target, date, own horizon); delete it (two taps; holdings must move first). */
function ManageModal({ pf, onClose, onSaved }: { pf?: Pf; onClose: () => void; onSaved: (id: string) => void }) {
  const { kid } = useApp(), { t } = useT();
  const [name, setName] = useState(pf?.name ?? t('pf.defaultName', { n: kid.portfolios.length + 1 })), [emoji, setEmoji] = useState(pf?.emoji ?? PF_EMOJIS[kid.portfolios.length % PF_EMOJIS.length]);
  const [target, setTarget] = useState(pf?.target ?? 0), [date, setDate] = useState(pf?.targetDate ?? ''), [hz, setHz] = useState<Horizon | ''>(pf?.horizon ?? '');
  const [sure, setSure] = useState(false), [moveTo, setMoveTo] = useState(''), [err, setErr] = useState<PfError | null>(null);
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(false), 4000); return () => clearTimeout(id); }, [sure]);
  const others = kid.portfolios.filter((x) => x.id !== pf?.id), needMove = !!pf && pf.holdings.length > 0;
  const save = () => {
    const patch = { name: name.trim().slice(0, 40), emoji, target: target > 0 ? target : undefined, targetDate: target > 0 && date ? date : undefined, horizon: hz || undefined };
    if (pf) actions.setKid((k) => editPortfolio(k, pf.id, patch));
    else { const id = newId(); actions.setKid((k) => addPortfolio(k, { ...newPortfolio(id, patch.name, emoji), ...patch })); onSaved(id); }
    onClose();
  };
  const del = () => {
    if (!pf) return;
    if (!sure) { setSure(true); return; }
    const r = deletePortfolio(kid, pf.id, moveTo || undefined);
    if (!r.ok) { setErr(r.error); setSure(false); return; }
    actions.setKid(() => r.kid); onSaved(ALL); onClose();
  };
  return (
    <Modal title={pf ? t('pf.manageTitle') : t('pf.new')} onClose={onClose}>
      <Field label={t('pf.pfName')}><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('pf.emoji')}><Chips value={emoji} onChange={setEmoji} options={PF_EMOJIS.map((e) => ({ v: e, label: e }))} /></Field>
      <Field label={t('pf.target')}><NumInput value={target} onChange={setTarget} placeholder="Rp" /></Field>
      {target > 0 && <Field label={t('pf.targetDate')}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>}
      <Field label={t('pf.horizon')}><Chips<Horizon | ''> value={hz} onChange={setHz} options={[{ v: '', label: t('pf.horizonSame') }, ...(['short', 'medium', 'long'] as Horizon[]).map((h) => ({ v: h, label: t('horizon.' + h) }))]} /></Field>
      <Button big disabled={!name.trim()} onClick={save}>{t('common.save')}</Button>
      {pf && (
        <>
          <H>{t('pf.delete')}</H>
          {others.length === 0 ? <p className="muted">{t('pf.last')}</p> : (
            <>
              {needMove && <Field label={t('pf.moveTo')}><select value={moveTo} onChange={(e) => { setMoveTo(e.target.value); setErr(null); setSure(false); }}><option value="">—</option>{others.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.name}</option>)}</select></Field>}
              {err && <p className="err">{t(err === 'last' ? 'pf.last' : 'pf.moveNeeded')}</p>}
              <Button kind="danger" disabled={needMove && !moveTo} onClick={del}>{sure ? t('pf.deleteSure') : t('pf.delete')}</Button>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

function AddModal({ pid, preset, onClose }: { pid: string; preset?: Kind; onClose: () => void }) {
  const { t } = useT(), { isParent } = useApp(), [kind, setKind] = useState<Kind>(preset ?? 'cash'), [name, setName] = useState(preset ? t('pf.ex.' + preset) : ''), [note, setNote] = useState(''), [now, setNow] = useState(0);
  return (
    <Modal title={t('pf.add')} onClose={onClose}>
      <Field label={t('pf.kind')}><Chips value={kind} onChange={(k) => { if (!name || KINDS.some((x) => name === t('pf.ex.' + x))) setName(t('pf.ex.' + k)); setKind(k); }} options={KINDS.map((k) => ({ v: k, label: `${KIND_EMOJI[k]} ${t('bucket.' + k)}` }))} /></Field>
      <small className="muted">{t('bucket.' + kind + '.d')}</small>
      <Field label={t('pf.name')}><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('pf.note')}><input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} /></Field>
      {isParent && <Field label={t('pf.newValue')}><NumInput value={now} onChange={setNow} placeholder="Rp" /></Field>}
      <Button big disabled={!name.trim()} onClick={() => { actions.setKid((k) => addHolding(k, pid, { id: uid(), name: name.trim(), kind, invested: now, value: now, updated: today(), note: note.trim() })); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}

/** Put in (Invest jar → holding) or take out (holding → Save jar). Shows a friendly message instead of letting too much through. */
function MoveModal({ pid, h, mode, onClose }: { pid: string; h: Holding; mode: 'in' | 'out'; onClose: () => void }) {
  const { kid } = useApp(), { t, money } = useT(), [amount, setAmount] = useState(0), [err, setErr] = useState<PfError | null>(null);
  const left = investLeft(kid, today());
  const go = () => {
    const note = t(mode === 'in' ? 'pf.putNote' : 'pf.takeNote', { n: h.name }), r = (mode === 'in' ? putIn : takeOut)(kid, pid, h.id, amount, today(), uid(), note);
    if (!r.ok) return setErr(r.error);
    actions.setKid(() => r.kid); fx('celebrate'); onClose();
  };
  return (
    <Modal title={`${KIND_EMOJI[h.kind]} ${h.name}`} onClose={onClose}>
      <p className="muted">{t(mode === 'in' ? 'pf.putIn.d' : 'pf.takeOut.d', { n: h.name })}</p>
      <small>{mode === 'in' ? t('pf.jarLeft', { a: money(Math.max(0, left)) }) : `${t('pf.worth')} ${money(h.value)}`}</small>
      <Field label={t('common.amount')}><NumInput value={amount} onChange={(n) => { setAmount(n); setErr(null); }} placeholder="Rp" autoFocus /></Field>
      {err && <p className="err">{err === 'jar' ? t('pf.errJar', { a: money(Math.max(0, left)) }) : err === 'holding' ? t('pf.errHolding', { a: money(h.value) }) : t('pf.errAmount')}</p>}
      <Button big onClick={go}>{t(mode === 'in' ? 'pf.putIn' : 'pf.takeOut')}</Button>
    </Modal>
  );
}

/** Parent only: set what the holding is worth now (e.g. after a statement); shows the gain or loss right away. */
function UpdateModal({ pid, h, onClose }: { pid: string; h: Holding; onClose: () => void }) {
  const { t } = useT(), [v, setV] = useState(h.value), now = { invested: h.invested, value: v };
  return (
    <Modal title={`${t('pf.update')} · ${h.name}`} onClose={onClose}>
      <Field label={t('pf.newValue')}><NumInput value={v} onChange={setV} placeholder="Rp" autoFocus /></Field>
      <div className="row"><Mascot mood={moodOf(gainOf(now))} size={64} tappable={false} /><div><Gain h={now} /><p className="muted">{t(gainOf(now) > 0 ? 'pf.mood.up' : gainOf(now) < 0 ? 'pf.mood.down' : 'pf.mood.flat')}</p></div></div>
      <Button big onClick={() => { actions.setKid((k) => updateValue(k, pid, h.id, v, today())); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}
