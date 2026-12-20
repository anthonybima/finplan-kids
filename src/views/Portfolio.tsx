import { useState } from 'react';
import { Mascot, type Mood } from '../components/Mascot';
import { Bar, Button, Card, Chips, Field, H, Modal, Money, NumInput } from '../components/ui';
import { advise } from '../lib/advisor';
import { fmtShort, today } from '../lib/format';
import { fx } from '../lib/fx';
import { gainOf, gainPct, investLeft, mixOf, mixTip, portfolioValue, putIn, sumBy, takeOut, updateValue, type PfError } from '../lib/portfolio';
import { actions, uid, useApp } from '../lib/store';
import { KINDS, KIND_COLOR, KIND_EMOJI, type Holding, type Kind } from '../lib/types';
import { useT } from '../lib/useT';

const moodOf = (gain: number): Mood => (gain > 0 ? 'celebrate' : gain < 0 ? 'worried' : 'happy');
/** "Up Rp 50.000 (5%)" / "Down …" / "No change", green or red. */
function Gain({ h }: { h: Pick<Holding, 'invested' | 'value'> }) {
  const { t, money } = useT(), g = gainOf(h), p = gainPct(h).toFixed(1).replace(/\.0$/, '');
  return g === 0 ? <small className="muted">{t('pf.flat')}</small> : <b className={g > 0 ? 'good' : 'bad'}>{g > 0 ? '▲ ' : '▼ '}{t(g > 0 ? 'pf.up' : 'pf.down', { a: money(Math.abs(g), true), p: g > 0 ? p : p.replace('-', '') })}</b>;
}

export default function Portfolio() {
  const { kid, g, isParent } = useApp(), { t, money, theme, lang } = useT();
  const [modal, setModal] = useState<{ kind: 'add'; preset?: Kind } | { kind: 'in' | 'out' | 'upd'; id: string } | null>(null);
  const hs = kid.holdings, total = portfolioValue(hs), gain = sumBy(hs, gainOf), mine = mixOf(hs), rec = advise(g.macro, kid.horizon, kid.quiz).alloc, tip = mixTip(mine, rec, total <= 0);
  const target = modal && modal.kind !== 'add' ? hs.find((h) => h.id === modal.id) : undefined;
  return (
    <>
      <Card>
        <div className="row"><Mascot mood={moodOf(gain)} size={84} /><div className="grow"><H>{t('pf.title')}</H>
          <div className="label">{t('pf.value')}</div><div className="big-money"><Money n={total} /></div>
          <div className="label">{t('pf.gain')}</div><Gain h={{ invested: sumBy(hs, (h) => h.invested), value: total }} /></div></div>
        <H>{t('pf.mix', { m: theme.mascotName })}</H>
        {KINDS.map((k) => (
          <div key={k} className="mixrow"><div className="row between"><b>{KIND_EMOJI[k]} {t('bucket.' + k)}</b><small>{t('pf.mine')} {mine[k]}% · {t('pf.plan')} {rec[k]}%</small></div>
            <Bar pct={mine[k] / 100} color={KIND_COLOR[k]} /><Bar pct={rec[k] / 100} color={KIND_COLOR[k] + '66'} /></div>
        ))}
        <p className="note">💡 {t(tip.key, { m: theme.mascotName })}</p>
      </Card>
      <Card>
        <div className="row between"><H>{t('pf.holdings')}</H><Button onClick={() => setModal({ kind: 'add' })}>＋ {t('common.add')}</Button></div>
        {hs.length === 0 && (
          <><p className="muted">{t('pf.empty')}</p>
            <div className="chips">{KINDS.map((k) => <button key={k} type="button" className="chip" onClick={() => setModal({ kind: 'add', preset: k })}>{KIND_EMOJI[k]} {t('pf.ex.' + k)}</button>)}</div></>
        )}
        {hs.map((h) => (
          <div key={h.id} className="holding">
            <div className="row between"><b>{KIND_EMOJI[h.kind]} {h.name}</b><span className="jchip" style={{ background: KIND_COLOR[h.kind] }}>{t('bucket.' + h.kind)}</span></div>
            {h.note && <small className="muted">{h.note}</small>}
            <div className="row between"><small>{t('pf.invested')} {money(h.invested, true)}</small><b>{t('pf.worth')} {money(h.value, true)}</b></div>
            <div className="row between"><Gain h={h} />{h.updated && <small className="muted">{t('pf.updated', { d: fmtShort(h.updated, lang) })}</small>}</div>
            <div className="row">
              <Button onClick={() => setModal({ kind: 'in', id: h.id })}>{t('pf.putIn')}</Button>
              <Button kind="ghost" disabled={h.value <= 0} onClick={() => setModal({ kind: 'out', id: h.id })}>{t('pf.takeOut')}</Button>
              {isParent ? <Button kind="ghost" onClick={() => setModal({ kind: 'upd', id: h.id })}>{t('pf.update')}</Button> : <small className="muted">{t('common.parentOnly')}</small>}
              {h.value <= 0 && <Button kind="ghost" onClick={() => actions.setKid((k) => ({ ...k, holdings: k.holdings.filter((x) => x.id !== h.id) }))}>{t('pf.remove')}</Button>}
            </div>
          </div>
        ))}
        <p className="note">👪 {t('adv.disclaimer')}</p>
      </Card>
      {modal?.kind === 'add' && <AddModal preset={modal.preset} onClose={() => setModal(null)} />}
      {modal && modal.kind !== 'add' && target && (modal.kind === 'upd' ? <UpdateModal h={target} onClose={() => setModal(null)} /> : <MoveModal h={target} mode={modal.kind} onClose={() => setModal(null)} />)}
    </>
  );
}

function AddModal({ preset, onClose }: { preset?: Kind; onClose: () => void }) {
  const { t } = useT(), { isParent } = useApp(), [kind, setKind] = useState<Kind>(preset ?? 'cash'), [name, setName] = useState(preset ? t('pf.ex.' + preset) : ''), [note, setNote] = useState(''), [now, setNow] = useState(0);
  return (
    <Modal title={t('pf.add')} onClose={onClose}>
      <Field label={t('pf.kind')}><Chips value={kind} onChange={(k) => { if (!name || KINDS.some((x) => name === t('pf.ex.' + x))) setName(t('pf.ex.' + k)); setKind(k); }} options={KINDS.map((k) => ({ v: k, label: `${KIND_EMOJI[k]} ${t('bucket.' + k)}` }))} /></Field>
      <small className="muted">{t('bucket.' + kind + '.d')}</small>
      <Field label={t('pf.name')}><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('pf.note')}><input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} /></Field>
      {isParent && <Field label={t('pf.newValue')}><NumInput value={now} onChange={setNow} placeholder="Rp" /></Field>}
      <Button big disabled={!name.trim()} onClick={() => { actions.setKid((k) => ({ ...k, holdings: [...k.holdings, { id: uid(), name: name.trim(), kind, invested: now, value: now, updated: today(), note: note.trim() }] })); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}

/** Put in (Invest jar → holding) or take out (holding → Save jar). Shows a friendly message instead of letting too much through. */
function MoveModal({ h, mode, onClose }: { h: Holding; mode: 'in' | 'out'; onClose: () => void }) {
  const { kid } = useApp(), { t, money } = useT(), [amount, setAmount] = useState(0), [err, setErr] = useState<PfError | null>(null);
  const left = investLeft(kid, today());
  const go = () => {
    const note = t(mode === 'in' ? 'pf.putNote' : 'pf.takeNote', { n: h.name }), r = (mode === 'in' ? putIn : takeOut)(kid, h.id, amount, today(), uid(), note);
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
function UpdateModal({ h, onClose }: { h: Holding; onClose: () => void }) {
  const { t } = useT(), [v, setV] = useState(h.value), now = { invested: h.invested, value: v };
  return (
    <Modal title={`${t('pf.update')} · ${h.name}`} onClose={onClose}>
      <Field label={t('pf.newValue')}><NumInput value={v} onChange={setV} placeholder="Rp" autoFocus /></Field>
      <div className="row"><Mascot mood={moodOf(gainOf(now))} size={64} tappable={false} /><div><Gain h={now} /><p className="muted">{t(gainOf(now) > 0 ? 'pf.mood.up' : gainOf(now) < 0 ? 'pf.mood.down' : 'pf.mood.flat')}</p></div></div>
      <Button big onClick={() => { actions.setKid((k) => updateValue(k, h.id, v, today())); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}
