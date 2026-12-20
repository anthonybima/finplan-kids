import { useEffect, useState } from 'react';
import { Button, Card, H } from '../components/ui';
import { addPasskey, changePassword, listPasskeys, removePasskey, signOut, signOutEverywhere, useAccount, type Passkey } from '../lib/account';
import { DATE_LOC } from '../lib/money';
import { passwordOk } from '../lib/passwords';
import { useT } from '../lib/useT';
import { PwField, PwRules, errText } from './Login';

/** Me → Security: Face ID / fingerprint devices, change password, sign out. Shown only when signed in to a server account. */
export default function Security() {
  const { t, lang } = useT(), a = useAccount();
  const [keys, setKeys] = useState<Passkey[]>([]), [msg, setMsg] = useState(''), [bad, setBad] = useState(''), [open, setOpen] = useState(false);
  const [oldPw, setOld] = useState(''), [newPw, setNew] = useState(''), [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const load = () => listPasskeys().then(setKeys).catch(() => {});
  useEffect(() => { void load(); }, [a.passkeys]);
  const date = (s: string) => new Date(s).toLocaleDateString(DATE_LOC[lang]);
  const add = async () => { setBad(''); setBusy(true); try { await addPasskey(); } catch { setBad(t('bio.failed')); } setBusy(false); };
  const change = async () => {
    setBad(''); setMsg('');
    if (!passwordOk(newPw, a.email)) return setBad(t('pw.weak'));
    setBusy(true);
    try { await changePassword(oldPw, newPw); setMsg(t('sec.pwChanged')); setOld(''); setNew(''); setOpen(false); } catch (e) { setBad(errText(e, t)); }
    setBusy(false);
  };
  return (
    <Card>
      <H>🛡️ {t('sec.title')}</H>
      <small>{t('sec.signedAs', { email: a.email })}</small>
      <h3 style={{ marginTop: 12, fontSize: 16 }}>🫆 {t('sec.passkeys')}</h3>
      {!keys.length && <p className="muted">{t('sec.none')}</p>}
      <div className="stack" style={{ gap: 8 }}>{keys.map((k) => (
        <div className="pk" key={k.id}><div><b>{k.name}</b><small>{t('sec.added', { d: date(k.created) })} · {k.last_used ? t('sec.lastUsed', { d: date(k.last_used) }) : t('sec.never')}</small></div>
          <Button kind="danger" onClick={async () => { await removePasskey(k.id); void load(); }}>{t('sec.remove')}</Button></div>
      ))}</div>
      {a.bioSupported ? <Button kind="ghost" disabled={busy} onClick={add}>＋ {t('sec.add')}</Button> : <small>{t('sec.unsupported')}</small>}
      <h3 style={{ marginTop: 12, fontSize: 16 }}>🔑 {t('sec.changePw')}</h3>
      {open ? <>
        <PwField label={t('sec.oldPw')} value={oldPw} onChange={setOld} autoComplete="current-password" />
        <PwField label={t('sec.newPw')} value={newPw} onChange={setNew} autoComplete="new-password" />
        <PwRules pw={newPw} email={a.email} />
        <div className="row"><Button disabled={busy || !oldPw || !newPw} onClick={change}>{t('common.save')}</Button><Button kind="ghost" onClick={() => setOpen(false)}>{t('common.cancel')}</Button></div>
      </> : <Button kind="ghost" onClick={() => setOpen(true)}>{t('sec.changePw')}</Button>}
      {bad && <p className="err" role="alert">{bad}</p>}{msg && <p className="good" role="status">{msg}</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <Button kind="ghost" onClick={signOut}>{t('sec.signOut')}</Button>
        <Button kind="danger" onClick={() => { if (sure) void signOutEverywhere(); else { setSure(true); setTimeout(() => setSure(false), 5000); } }}>{sure ? t('sec.confirmAll') : t('sec.signOutAll')}</Button>
      </div>
    </Card>
  );
}
