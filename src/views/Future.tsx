import { useEffect, useMemo, useRef, useState } from 'react';
import { Mascot } from '../components/Mascot';
import { Card, Field, H, Money, NumInput } from '../components/ui';
import { advise } from '../lib/advisor';
import { monthKey, today } from '../lib/format';
import { jarStates } from '../lib/jars';
import { bucketValues } from '../lib/portfolio';
import { project } from '../lib/projection';
import { actions, useApp } from '../lib/store';
import { KINDS, KIND_COLOR, JAR_COLOR, type ProjInputs } from '../lib/types';
import { useT } from '../lib/useT';

const PARTS = [['saved', JAR_COLOR.save], ['invested', JAR_COLOR.invest], ['growth', '#b79cff']] as const;
const WHATIF_STEP = 10000, WHATIF_MAX = 200000;

export default function Future() {
  const { kid, g, isParent } = useApp(), { t, money, theme } = useT(), p = kid.proj;
  const [extra, setExtra] = useState(0), [cheer, setCheer] = useState(false), prev = useRef<number | null>(null);
  const set = (patch: Partial<ProjInputs>) => actions.setKid((k) => ({ ...k, proj: { ...k.proj, ...patch } }));
  const mix = advise(g.macro, kid.horizon, kid.quiz).alloc;
  const saveJar = Math.max(0, jarStates(kid, monthKey(today())).find((j) => j.jar === 'save')?.left ?? 0);
  const args = useMemo(() => ({ start: { save: saveJar, buckets: bucketValues(kid.holdings) }, allowance: kid.allowance, split: kid.split, inputs: p, mix, goalNeeds: kid.goals.filter((x) => !x.done).map((x) => x.target - x.saved) }), [kid.holdings, kid.allowance, kid.split, kid.goals, p, mix.cash, mix.bonds, mix.stocks, saveJar]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = useMemo(() => project(args), [args]), res = useMemo(() => project({ ...args, extraSave: extra }), [args, extra]);
  useEffect(() => { // the mascot cheers whenever the projection grows
    const was = prev.current; prev.current = res.total;
    if (was == null || res.total <= was + 1) return;
    setCheer(true); const id = setTimeout(() => setCheer(false), 2400); return () => clearTimeout(id);
  }, [res.total]);
  const max = Math.max(1, ...res.years.map((y) => y.total)), goals = kid.goals.filter((x) => !x.done), monthlySave = res.months[0].save;
  const eta = (m: number | null, name: string) => m === 0 ? t('fu.eta.now', { g: name }) : m == null ? t(monthlySave > 0 ? 'fu.eta.far' : 'fu.eta.never', { g: name }) : m === 1 ? t('fu.eta.1', { g: name }) : m >= 24 ? t('fu.eta.y', { g: name, y: (m / 12).toFixed(1).replace(/\.0$/, '') }) : t('fu.eta', { g: name, m });
  return (
    <>
      <Card className="hero-fu">
        <div className="row"><Mascot mood={cheer ? 'celebrate' : 'happy'} size={84} /><div className="grow">
          <div className="label">{t(p.years === 1 ? 'fu.headline.1' : 'fu.headline', { n: p.years })}</div>
          <div className="big-money"><Money n={res.total} /></div>
          {cheer && <small className="good">{t('fu.cheer')}</small>}</div></div>
        <small className="muted">{t('fu.estimates')}</small>
      </Card>
      <Card>
        <H>🎚️ {t('fu.whatif')}</H>
        <label className="field"><span>{t('fu.whatif.v', { a: money(extra) })}</span>
          <input type="range" min={0} max={WHATIF_MAX} step={WHATIF_STEP} value={extra} onChange={(e) => setExtra(+e.target.value)} /></label>
        {extra > 0 && <p className="good"><b>{t('fu.whatif.gain', { a: money(res.total - base.total) })}</b></p>}
      </Card>
      <Card>
        <H>{t('fu.chart')}</H>
        <div className="ybars" role="img" aria-label={t('fu.chart')}>
          {res.years.map((y) => (
            <div key={y.year} className="ycol" title={`${t('fu.year')} ${y.year}: ${money(y.total)}`}>
              <small>{money(y.total, true)}</small>
              <div className="ystack" style={{ height: `${Math.round((y.total / max) * 100)}%` }}>
                {PARTS.map(([k, c]) => <i key={k} style={{ flexGrow: Math.max(0, y[k]), background: c }} />)}
              </div>
              <b>{y.year}</b>
            </div>
          ))}
        </div>
        <div className="row legend">{PARTS.map(([k, c]) => <span key={k}><i style={{ background: c }} /> {t('fu.' + k)}</span>)}</div>
        <H>{t('fu.table')}</H>
        <table className="tbl"><thead><tr><th>{t('fu.year')}</th><th>{t('fu.saved')}</th><th>{t('fu.invested')}</th><th>{t('fu.growth')}</th><th>{t('fu.total')}</th></tr></thead>
          <tbody>{res.years.map((y) => <tr key={y.year}><td>{y.year}</td><td>{money(y.saved, true)}</td><td>{money(y.invested, true)}</td><td>{money(y.growth, true)}</td><td><b>{money(y.total, true)}</b></td></tr>)}</tbody></table>
      </Card>
      <Card>
        <H>🎯 {t('fu.goals')}</H>
        {goals.length === 0 ? <p className="muted">{t('fu.noGoals')}</p> : goals.map((x, i) => <p key={x.id} className="eta"><b>{eta(res.goalEta[i], `${x.emoji} ${x.name}`)}</b></p>)}
      </Card>
      <Card>
        <H>⚙️ {t('fu.inputs')}</H>
        <p className="muted">{t('fu.allowance')}: <b>{money(kid.allowance)}</b></p>
        <Field label={t('fu.chores')}><NumInput value={p.chores} onChange={(n) => set({ chores: n })} placeholder="Rp" /></Field>
        <Field label={t('fu.gifts')}><NumInput value={p.gifts} onChange={(n) => set({ gifts: n })} placeholder="Rp" /></Field>
        <Field label={t('fu.raise')}><NumInput value={p.raise} onChange={(n) => set({ raise: Math.min(100, n) })} /></Field>
        <label className="field"><span>{t('fu.years', { n: p.years })}</span><input type="range" min={1} max={10} step={1} value={p.years} onChange={(e) => set({ years: +e.target.value })} /></label>
        <H>{t('fu.rates')}</H>
        {isParent ? <div className="split">{KINDS.map((k) => <Field key={k} label={t('bucket.' + k)}><NumInput value={p.rates[k]} onChange={(n) => set({ rates: { ...p.rates, [k]: Math.min(100, n) } })} /></Field>)}</div>
          : <div className="row">{KINDS.map((k) => <span key={k} className="jchip" style={{ background: KIND_COLOR[k] }}>{t('bucket.' + k)} {p.rates[k]}%</span>)}<small className="muted">{t('common.parentOnly')}</small></div>}
        <small className="muted">{t('fu.mixNote', { m: theme.mascotName, c: mix.cash, b: mix.bonds, s: mix.stocks })}</small>
        <p className="note">⚠️ {t('fu.estimates')}</p>
      </Card>
    </>
  );
}
