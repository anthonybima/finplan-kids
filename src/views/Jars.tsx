import { useState } from 'react';
import { Jar } from '../components/Jar';
import { fx } from '../lib/fx';
import { TxnModal } from '../components/TxnModal';
import { AutoToggle } from '../components/AutoInvest';
import { Bar, Button, Money, Card, Chips, Field, H, Modal, NumInput } from '../components/ui';
import { addToGoal, goalPct, jarStates, splitTotal, splitValid, weeklySaving, weeksToGo } from '../lib/jars';
import { monthKey, today } from '../lib/format';
import { actions, uid, useApp } from '../lib/store';
import { useT } from '../lib/useT';
import { CATS, JARS, JAR_COLOR, JAR_EMOJI, type JarId } from '../lib/types';

const GOAL_EMOJI = ['🎮', '🚲', '🧸', '📚', '🎧', '⚽', '🎨', '✈️'];

export default function Jars({ go }: { go: (tab: string) => void }) {
  const { kid, isParent } = useApp(), { t, money } = useT();
  const [adding, setAdding] = useState<JarId | 'any' | null>(null), [openJar, setOpenJar] = useState<JarId | null>(null);
  const [goalModal, setGoalModal] = useState(false), [fund, setFund] = useState<string | null>(null);
  const month = monthKey(today()), js = jarStates(kid, month), weekly = weeklySaving(js);
  const setSplit = (j: JarId, v: number) => actions.setKid((k) => ({ ...k, split: { ...k.split, [j]: Math.max(0, Math.min(100, v)) } }));
  const list = kid.txns.filter((x) => monthKey(x.date) === month && (!openJar || (x.type === 'out' && x.jar === openJar)));
  return (
    <div className="stack">
      <Card>
        <div className="row between"><H>{t('jars.title')}</H><Button onClick={() => setAdding('any')}>＋ {t('common.add')}</Button></div>
        <div className="jar-grid">
          {js.map((j) => (
            <button key={j.jar} className={`jar-card ${openJar === j.jar ? 'sel' : ''}`} onClick={() => setOpenJar(openJar === j.jar ? null : j.jar)}>
              <Jar level={j.level} color={JAR_COLOR[j.jar]} emoji={JAR_EMOJI[j.jar]} over={j.over} />
              <b>{t('jar.' + j.jar)} · {kid.split[j.jar]}%</b>
              <small>{t('jar.' + j.jar + '.d')}</small>
              <span className={j.over ? 'bad' : 'good'}>{j.over ? <>{t('jars.over')} <Money n={-j.left} compact /></> : <><Money n={j.left} compact /> {t('jars.left')}</>}</span>
            </button>
          ))}
        </div>
        <div className="row between"><small className="note">🤖 {t(kid.autoInvest ? 'ai.on' : 'ai.off')}</small><Button kind="ghost" onClick={() => go('invest')}>{t('ai.inPf')}</Button></div>
      </Card>
      <Card>
        <div className="row between"><H>{t('jars.history')}{openJar ? ` · ${t('jar.' + openJar)}` : ''}</H></div>
        {list.length === 0 ? <p className="muted">{t('txn.empty')}</p> : list.slice(0, 40).map((x) => (
          <div key={x.id} className="txn">
            <span className="em">{CATS[x.cat]}</span><div className="grow"><b>{x.note || t('cat.' + x.cat)}</b><small>{x.autoFrom !== undefined && <>{t('ai.chip')} · </>}{x.date} · {JAR_EMOJI[x.jar]} {t('jar.' + x.jar)}</small></div>
            <span className={x.type === 'in' ? 'good' : ''}>{x.type === 'in' ? '+' : '−'}{money(x.amount)}</span>
            {x.cat === 'invest' ? <span className="x" title={t(x.autoFrom !== undefined ? 'ai.lock' : 'mn.investLock')} aria-label={t('mn.investLock')}>🔒</span> : <button className="x" aria-label={t('common.delete')} onClick={() => actions.removeTxn(x.id)}>✕</button>}
          </div>
        ))}
      </Card>
      <Card>
        <H>⚙️ {t('jars.allowance')}</H>
        {isParent ? (
          <>
            <Field label={t('jars.allowance')}><NumInput value={kid.allowance} onChange={(n) => actions.setKid((k) => ({ ...k, allowance: n }))} /></Field>
            <div className="split">{JARS.map((j) => <Field key={j} label={`${JAR_EMOJI[j]} ${t('jar.' + j)} %`}><NumInput value={kid.split[j]} onChange={(n) => setSplit(j, n)} /></Field>)}</div>
            {!splitValid(kid.split) && <p className="err">{t('jars.splitBad', { n: splitTotal(kid.split) })}</p>}
            <AutoToggle />
          </>
        ) : <><p className="muted">{t('common.parentOnly')} · {money(kid.allowance)}</p><AutoToggle /></>}
      </Card>
      <Card>
        <div className="row between"><H>🎯 {t('goal.title')}</H><Button onClick={() => setGoalModal(true)}>＋ {t('goal.new')}</Button></div>
        {kid.goals.length === 0 && <p className="muted">{t('home.noGoal')}</p>}
        {kid.goals.map((g) => {
          const w = weeksToGo(g, weekly);
          return (
            <div key={g.id} className="goal">
              <div className="row between"><b>{g.emoji} {g.name}</b><button className="x" aria-label={t('common.delete')} onClick={() => actions.setKid((k) => ({ ...k, goals: k.goals.filter((y) => y.id !== g.id) }))}>✕</button></div>
              <Bar pct={goalPct(g)} color={g.done ? '#2FBF8F' : '#FF8A3D'} />
              <div className="row between"><small>{t('goal.of', { a: money(g.saved), b: money(g.target) })}</small><small>{g.done ? t('goal.reached') : w == null ? t('goal.weeksNone') : t('goal.weeks', { n: w })}</small></div>
              {!g.done && <Button kind="ghost" onClick={() => setFund(g.id)}>＋ {t('goal.addMoney')}</Button>}
            </div>
          );
        })}
      </Card>
      {adding && <TxnModal jar={adding === 'any' ? undefined : adding} onClose={() => setAdding(null)} />}
      {goalModal && <GoalModal onClose={() => setGoalModal(false)} />}
      {fund && <FundModal id={fund} onClose={(reached) => { setFund(null); if (reached) fx('celebrate'); }} />}
    </div>
  );
}

function GoalModal({ onClose }: { onClose: () => void }) {
  const { t } = useT(), [name, setName] = useState(''), [emoji, setEmoji] = useState(GOAL_EMOJI[0]), [target, setTarget] = useState(0);
  return (
    <Modal title={t('goal.new')} onClose={onClose}>
      <Field label={t('goal.name')}><input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></Field>
      <Chips value={emoji} onChange={setEmoji} options={GOAL_EMOJI.map((e) => ({ v: e, label: e }))} />
      <Field label={t('goal.target')}><NumInput value={target} onChange={setTarget} placeholder="Rp" /></Field>
      <Button big disabled={!name.trim() || !(target > 0)} onClick={() => { actions.setKid((k) => ({ ...k, goals: [...k.goals, { id: uid(), name: name.trim(), emoji, target, saved: 0 }] })); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}

function FundModal({ id, onClose }: { id: string; onClose: (reached?: boolean) => void }) {
  const { kid } = useApp(), { t } = useT(), [amount, setAmount] = useState(0), g = kid.goals.find((x) => x.id === id)!;
  return (
    <Modal title={`${g.emoji} ${g.name}`} onClose={() => onClose()}>
      <Field label={t('common.amount')}><NumInput value={amount} onChange={setAmount} placeholder="Rp" autoFocus /></Field>
      <Button big disabled={!(amount > 0)} onClick={() => { actions.setKid((k) => addToGoal(k, id, amount, today(), uid(), `🎯 ${g.name}`)); onClose(g.saved + amount >= g.target); }}>{t('common.save')}</Button>
    </Modal>
  );
}
