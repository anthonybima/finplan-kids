import { useState } from 'react';
import { UnitPile } from '../components/Fx';
import { Mascot } from '../components/Mascot';
import { Button, Card, Chips, Field, H, Modal, NumInput } from '../components/ui';
import { WEATHER_EMOJI, advise, riskScore, type Alloc } from '../lib/advisor';
import { PENGUIN_SYSTEM, askPenguin, canUseClaude } from '../lib/claude';
import { NUM_LOC } from '../lib/money';
import { fmtShort } from '../lib/format';
import { actions, useApp } from '../lib/store';
import { useT } from '../lib/useT';
import type { Horizon, Macro, Trend } from '../lib/types';

const TRENDS: Trend[] = ['rising', 'steady', 'falling'], HORIZONS: Horizon[] = ['short', 'medium', 'long'];
const BUCKETS: (keyof Alloc)[] = ['cash', 'bonds', 'stocks'];
const BUCKET_COLOR = { cash: '#5cc8ff', bonds: '#ffb454', stocks: '#7ddc8c' };

export default function Advisor() {
  const { g, kid, isParent, profile } = useApp(), { t, lang, money, theme } = useT();
  const [edit, setEdit] = useState(false);
  const m = g.macro, adv = advise(m, kid.horizon, kid.quiz), rs = riskScore(kid.quiz);
  const setQuiz = (i: number, v: number) => actions.setKid((k) => ({ ...k, quiz: k.quiz.map((x, j) => (j === i ? v : x)) }));
  const dials: [string, string, string][] = [
    ['biRate', `${m.biRate}%`, t('trend.' + m.biTrend)], ['inflation', `${m.inflation}%`, ''], ['growth', `~${m.growth}%`, ''], ['usdIdr', m.usdIdr.toLocaleString(NUM_LOC[lang]), m.usdIdr > 17000 ? t('macro.weakIdr') : ''], ['fed', `${m.fed}%`, t('trend.' + m.fedTrend)],
  ];
  const context = `Money weather: ${adv.weather}. BI-Rate ${m.biRate}% (${m.biTrend}), inflation ${m.inflation}%, growth ${m.growth}%, USD/IDR ${m.usdIdr}, Fed ${m.fed}% (${m.fedTrend}), data as of ${m.asOf}.
Kid: ${profile.name}, horizon ${kid.horizon}, brave-meter ${rs}/6. Advisor's picture: cash ${adv.alloc.cash}%, bonds ${adv.alloc.bonds}%, stocks ${adv.alloc.stocks}%. Pocket money ${money(kid.allowance)} a month.`;
  return (
    <div className="stack">
      <Card className={`weather ${adv.weather}`}>
        <div className="row between"><H>{t('adv.weather')}</H><small>{t('adv.asOf', { d: fmtShort(m.asOf, lang) })}</small></div>
        <div className="row">
          <div className="wx">{WEATHER_EMOJI[adv.weather]}</div>
          <div><b>{t('weather.' + adv.weather)}</b><p className="muted">{t('weather.' + adv.weather + '.d')}</p></div>
          <Mascot mood={adv.stress >= 4 ? 'worried' : 'happy'} size={70} />
        </div>
        <div className="dials">{dials.map(([k, v, tr]) => <div key={k} className="dial" title={t('dial.' + k + '.d')}><small>{t('dial.' + k)}</small><b>{v}</b>{tr && <em>{tr}</em>}</div>)}</div>
        {isParent ? <Button kind="ghost" onClick={() => setEdit(true)}>✏️ {t('adv.edit')}</Button> : <small className="muted">{t('common.parentOnly')}</small>}
      </Card>
      <Card>
        <H>{t('adv.horizon')}</H>
        <Chips value={kid.horizon} onChange={(h) => actions.setKid((k) => ({ ...k, horizon: h }))} options={HORIZONS.map((h) => ({ v: h, label: t('horizon.' + h) }))} />
        <H>🧩 {t('quiz.title')}</H>
        {[0, 1, 2].map((i) => (
          <div key={i} className="q"><b>{t('quiz.q' + i)}</b>
            <Chips value={kid.quiz[i] ?? -1} onChange={(v) => setQuiz(i, v)} options={[0, 1, 2].map((v) => ({ v, label: t(`quiz.q${i}.${v}`) }))} />
          </div>
        ))}
        <small className="muted">{t('adv.risk', { n: rs })}</small>
      </Card>
      <Card>
        <H>{theme.icon} {t('adv.result')}</H>
        <div className="piles">
          {BUCKETS.map((b) => (
            <div key={b} className="pile">
              <UnitPile n={Math.round(adv.alloc[b] / 4)} label={t('bucket.' + b)} />
              <b style={{ color: BUCKET_COLOR[b] }}>{adv.alloc[b]}%</b><b>{t('bucket.' + b)}</b><small>{t('bucket.' + b + '.d')}</small>
            </div>
          ))}
        </div>
        <H>{t('adv.why')}</H>
        <ul className="why">{adv.reasons.map((r, i) => <li key={i}>{t(r.key, r.p)}</li>)}</ul>
        <p className="note">👪 {t('adv.disclaimer')}</p>
      </Card>
      <AskPenguin system={PENGUIN_SYSTEM(context, lang, theme.coach)} />
      {edit && <MacroModal m={m} onClose={() => setEdit(false)} />}
    </div>
  );
}

function AskPenguin({ system }: { system: string }) {
  const { g } = useApp(), { t } = useT();
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const send = async () => {
    const next = [...msgs, { role: 'user' as const, content: q.trim() }];
    setMsgs(next); setQ(''); setBusy(true); setErr('');
    try { setMsgs([...next, { role: 'assistant', content: await askPenguin(g.apiKey, system, next) }]); }
    catch (e: any) { setErr(e?.message === 'badkey' ? t('scan.badKey') : t('ask.err', { e: e?.message || e })); }
    finally { setBusy(false); }
  };
  return (
    <Card>
      <div className="row"><Mascot mood={busy ? 'thinking' : 'happy'} size={64} /><H>{t('ask.title')}</H></div>
      {!canUseClaude(g.apiKey) ? <p className="muted">{t('ask.needKey')}</p> : (
        <>
          <div className="chat">
            <div className="bubble bot">{t('ask.hello')}</div>
            {msgs.map((m, i) => <div key={i} className={`bubble ${m.role === 'user' ? 'me' : 'bot'}`}>{m.content}</div>)}
            {busy && <div className="bubble bot">{t('ask.thinking')}</div>}
          </div>
          {err && <p className="err">{err}</p>}
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (q.trim() && !busy) void send(); }}>
            <input className="grow" value={q} maxLength={300} placeholder={t('ask.hint')} onChange={(e) => setQ(e.target.value)} />
            <Button disabled={busy || !q.trim()}>{t('ask.send')}</Button>
          </form>
        </>
      )}
    </Card>
  );
}

function MacroModal({ m, onClose }: { m: Macro; onClose: () => void }) {
  const { t } = useT(), [d, setD] = useState<Macro>(m);
  const num = (k: 'biRate' | 'inflation' | 'growth' | 'usdIdr') => <NumInput value={d[k]} onChange={(n) => setD({ ...d, [k]: n })} />;
  const trend = (k: 'biTrend' | 'fedTrend') => <Chips value={d[k]} onChange={(v) => setD({ ...d, [k]: v })} options={TRENDS.map((x) => ({ v: x, label: t('trend.' + x) }))} />;
  return (
    <Modal title={t('adv.edit')} onClose={onClose}>
      <Field label={`${t('dial.biRate')} %`}>{num('biRate')}</Field>{trend('biTrend')}
      <Field label={`${t('dial.inflation')} %`}>{num('inflation')}</Field>
      <Field label={`${t('dial.growth')} %`}>{num('growth')}</Field>
      <Field label={t('dial.usdIdr')}>{num('usdIdr')}</Field>
      <Field label={`${t('dial.fed')} %`}><input value={d.fed} onChange={(e) => setD({ ...d, fed: e.target.value })} /></Field>{trend('fedTrend')}
      <Field label={t('dial.asOf')}><input type="date" value={d.asOf} onChange={(e) => setD({ ...d, asOf: e.target.value })} /></Field>
      <Button big onClick={() => { actions.setG({ macro: d }); onClose(); }}>{t('common.save')}</Button>
    </Modal>
  );
}
