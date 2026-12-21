import { useEffect, useMemo, useRef, useState } from 'react';
import { Mascot } from '../components/Mascot';
import { Card, Chips, Field, H, Money, NumInput } from '../components/ui';
import { today } from '../lib/format';
import { etaLine } from '../lib/eta';
import { ALL, pfById, projArgs, targetEta } from '../lib/portfolio';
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
  const [sel, setSel] = useState<string>(ALL), pf = pfById(kid, sel), one = !!pf, parts = one ? PARTS.slice(1) : PARTS;
  const args = useMemo(() => projArgs(kid, g.macro, pf ? sel : ALL, today()), [kid, g.macro, sel, pf]), mix = args.mix;
  const base = useMemo(() => project(args), [args]), res = useMemo(() => project({ ...args, extraSave: one ? 0 : extra }), [args, extra, one]);
  useEffect(() => { // the mascot cheers whenever the projection grows
    const was = prev.current; prev.current = res.total;
    if (was == null || res.total <= was + 1) return;
    setCheer(true); const id = setTimeout(() => setCheer(false), 2400); return () => clearTimeout(id);
  }, [res.total]);
  const max = Math.max(1, ...res.years.map((y) => y.total)), goals = kid.goals.filter((x) => !x.done), monthlySave = res.months[0].save;
  const eta = (m: number | null, name: string) => etaLine(t, m, name, (one ? res.months[0].invest : monthlySave) > 0);
  return (
    <>
      {kid.portfolios.length > 1 && <Card><H>{t('fu.scope')}</H><Chips value={pf ? sel : ALL} onChange={setSel} options={[{ v: ALL, label: `📊 ${t('pf.all')}` }, ...kid.portfolios.map((x) => ({ v: x.id, label: `${x.emoji} ${x.name}` }))]} />{one && !kid.autoInvest && <small className="muted">{t('pf.shareNote', { n: kid.portfolios.length })}</small>}</Card>}
      <Card className="hero-fu">
        <div className="row"><Mascot mood={cheer ? 'celebrate' : 'happy'} size={84} /><div className="grow">
          <div className="label">{t(p.years === 1 ? 'fu.headline.1' : 'fu.headline', { n: p.years })}</div>
          <div className="big-money"><Money n={res.total} /></div>
          {cheer && <small className="good">{t('fu.cheer')}</small>}</div></div>
        <small className="muted">{t('fu.estimates')}</small>
      </Card>
      {!one && <Card>
        <H>🎚️ {t('fu.whatif')}</H>
        <label className="field"><span>{t('fu.whatif.v', { a: money(extra) })}</span>
          <input type="range" min={0} max={WHATIF_MAX} step={WHATIF_STEP} value={extra} onChange={(e) => setExtra(+e.target.value)} /></label>
        {extra > 0 && <p className="good"><b>{t('fu.whatif.gain', { a: money(res.total - base.total) })}</b></p>}
      </Card>}
      <Card>
        <H>{t('fu.chart')}</H>
        <div className="ybars" role="img" aria-label={t('fu.chart')}>
          {res.years.map((y) => (
            <div key={y.year} className="ycol" title={`${t('fu.year')} ${y.year}: ${money(y.total)}`}>
              <small>{money(y.total, true)}</small>
              <div className="ystack" style={{ height: `${Math.round((y.total / max) * 100)}%` }}>
                {parts.map(([k, c]) => <i key={k} style={{ flexGrow: Math.max(0, y[k]), background: c }} />)}
              </div>
              <b>{y.year}</b>
            </div>
          ))}
        </div>
        <div className="row legend">{parts.map(([k, c]) => <span key={k}><i style={{ background: c }} /> {t('fu.' + k)}</span>)}</div>
        <H>{t('fu.table')}</H>
        <table className="tbl"><thead><tr><th>{t('fu.year')}</th>{!one && <th>{t('fu.saved')}</th>}<th>{t('fu.invested')}</th><th>{t('fu.growth')}</th><th>{t('fu.total')}</th></tr></thead>
          <tbody>{res.years.map((y) => <tr key={y.year}><td>{y.year}</td>{!one && <td>{money(y.saved, true)}</td>}<td>{money(y.invested, true)}</td><td>{money(y.growth, true)}</td><td><b>{money(y.total, true)}</b></td></tr>)}</tbody></table>
      </Card>
      <Card>
        <H>🎯 {one ? t('pf.target') : t('fu.goals')}</H>
        {pf ? (pf.target ? <p className="eta"><b>{eta(targetEta(kid, pf, g.macro, today()), `${pf.emoji} ${pf.name}`)}</b></p> : <p className="muted">{t('pf.noTarget')}</p>)
          : goals.length === 0 ? <p className="muted">{t('fu.noGoals')}</p> : goals.map((x, i) => <p key={x.id} className="eta"><b>{eta(res.goalEta[i], `${x.emoji} ${x.name}`)}</b></p>)}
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
        {kid.autoInvest && <small className="muted">🤖 {t('fu.autoNote', { m: theme.mascotName })}</small>}
        <p className="note">⚠️ {t('fu.estimates')}</p>
      </Card>
    </>
  );
}
