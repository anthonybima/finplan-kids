import { useRef, useState } from 'react';
import { Penguin } from '../components/Penguin';
import { Button, Card, Chips, Field, H } from '../components/ui';
import { COLORS, actions, hashPin, useApp } from '../lib/store';
import { useT } from '../lib/useT';

export default function Me() {
  const { g, profile, isParent, hasPin } = useApp(), { t } = useT();
  const [pin, setPin] = useState(''), [msg, setMsg] = useState(''), [newKid, setNewKid] = useState(''), [key, setKey] = useState(g.apiKey ?? ''), file = useRef<HTMLInputElement>(null);
  const unlock = () => { if (g.pin === hashPin(pin)) { actions.setParent(true); setMsg(''); } else setMsg(t('me.pinWrong')); setPin(''); };
  const setNewPin = () => { if (/^\d{4,8}$/.test(pin)) { actions.setG({ pin: hashPin(pin) }); actions.setParent(true); setMsg(''); } else setMsg(t('me.pinNew')); setPin(''); };
  const download = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([actions.exportJSON()], { type: 'application/json' })); a.download = `finplan-kids-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const upload = async (f?: File) => { if (!f) return; try { actions.importJSON(await f.text()); setMsg(t('me.imported')); } catch { setMsg(t('me.importBad')); } };
  return (
    <div className="stack">
      <Card>
        <H>{t('me.profiles')}</H>
        <div className="profiles">{g.profiles.map((p) => (
          <button key={p.id} className={`prof ${p.id === g.activeId ? 'sel' : ''}`} style={{ background: p.color }} onClick={() => actions.setG({ activeId: p.id })}>🐧<b>{p.name}</b></button>
        ))}</div>
        <Field label={t('common.name')}><input value={profile.name} maxLength={20} onChange={(e) => actions.editProfile(profile.id, { name: e.target.value })} /></Field>
        <Field label={t('me.color')}><Chips value={profile.color} onChange={(c) => actions.editProfile(profile.id, { color: c })} options={COLORS.map((c) => ({ v: c, label: <span className="dot" style={{ background: c }} /> }))} /></Field>
        <div className="row"><input className="grow" value={newKid} maxLength={20} placeholder={t('common.name')} onChange={(e) => setNewKid(e.target.value)} />
          <Button disabled={!isParent || !newKid.trim()} onClick={() => { actions.addProfile(newKid.trim()); setNewKid(''); }}>＋ {t('me.addKid')}</Button></div>
        {isParent && g.profiles.length > 1 && <Button kind="danger" onClick={() => actions.removeProfile(profile.id)}>{t('me.removeKid')}</Button>}
      </Card>
      <Card>
        <H>{t('me.language')}</H>
        <Chips value={g.lang} onChange={(l) => actions.setG({ lang: l })} options={[{ v: 'en', label: '🇬🇧 English' }, { v: 'id', label: '🇮🇩 Bahasa Indonesia' }]} />
      </Card>
      <Card>
        <div className="row between"><H>🔒 {t('me.parent')}</H><b>{isParent ? t('me.unlocked') : t('me.locked')}</b></div>
        {!isParent && <div className="row"><input className="grow" type="password" inputMode="numeric" autoComplete="off" value={pin} placeholder={t('me.pinEnter')} onChange={(e) => setPin(e.target.value)} /><Button onClick={unlock}>{t('me.unlock')}</Button></div>}
        {isParent && (
          <>
            {hasPin && <Button kind="ghost" onClick={() => actions.setParent(false)}>{t('me.lock')}</Button>}
            <div className="row"><input className="grow" type="password" inputMode="numeric" autoComplete="off" value={pin} placeholder={t('me.pinNew')} onChange={(e) => setPin(e.target.value)} /><Button onClick={setNewPin}>{hasPin ? t('me.pinChange') : t('me.pinSet')}</Button></div>
            {hasPin && <Button kind="ghost" onClick={() => actions.setG({ pin: undefined })}>{t('me.pinRemove')}</Button>}
            <Field label={t('me.apiKey')}><input type="password" autoComplete="off" value={key} placeholder="sk-ant-…" onChange={(e) => setKey(e.target.value)} onBlur={() => actions.setG({ apiKey: key.trim() || undefined })} /></Field>
            <small className="muted">{t('me.apiHint')}</small>
          </>
        )}
        {msg && <p className="err">{msg}</p>}
      </Card>
      <Card>
        <H>💾 {t('me.backup')}</H>
        <div className="row"><Button onClick={download}>{t('me.export')}</Button>
          <Button kind="ghost" disabled={!isParent} onClick={() => file.current?.click()}>{t('me.import')}</Button></div>
        <input ref={file} type="file" hidden accept="application/json,.json" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} />
        {isParent && <Button kind="danger" onClick={() => { if (confirm(t('me.resetAsk'))) actions.reset(); }}>{t('me.reset')}</Button>}
        <p className="muted">{t('me.about')}</p>
      </Card>
      <div className="center"><Penguin mood="happy" size={90} /></div>
    </div>
  );
}
