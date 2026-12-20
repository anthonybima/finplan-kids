import { useEffect, useRef, useState } from 'react';
import App from '../App';
import { Mascot } from '../components/Mascot';
import { Button, Card, H } from '../components/ui';
import { acceptBio, declineBio, initAccount, resolveOffer, setSayer, signOut, unlockWithBiometric, unlockWithPassword, useAccount } from '../lib/account';
import { useT } from '../lib/useT';
import Login, { PwField, errText } from './Login';

function Splash({ text }: { text: string }) {
  return <div className="auth"><div className="aurora" aria-hidden /><div className="auth-card"><Mascot mood="thinking" size={110} tappable={false} /><p className="muted">{text}</p></div></div>;
}

function LockScreen() {
  const { t } = useT(), a = useAccount();
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [usePw, setUsePw] = useState(!a.passkeys || !a.bioSupported);
  const tried = useRef(false);
  const bio = async () => { setBusy(true); setErr(''); const ok = await unlockWithBiometric(); setBusy(false); if (!ok) { setErr(t('bio.signinFailed')); setUsePw(true); } };
  useEffect(() => { if (!tried.current && a.passkeys && a.bioSupported) { tried.current = true; void bio(); } }); // eslint-disable-line react-hooks/exhaustive-deps
  const unlock = async () => { setBusy(true); setErr(''); try { await unlockWithPassword(pw); } catch (e) { setErr(errText(e, t)); } setBusy(false); };
  return (
    <div className="lock" role="dialog" aria-modal="true" aria-label={t('lock.title')}>
      <Card>
        <Mascot mood="sleepy" size={96} tappable={false} />
        <H>{t('lock.title')}</H><p className="muted">{t('lock.sub')}</p>
        {a.passkeys > 0 && a.bioSupported && <Button big disabled={busy} onClick={bio}>🫆 {t('lock.bio')}</Button>}
        {usePw ? <>
          <div style={{ textAlign: 'left' }}><PwField label={t('auth.password')} value={pw} onChange={setPw} autoComplete="current-password" onEnter={() => pw && unlock()} /></div>
          <Button big kind={a.passkeys && a.bioSupported ? 'ghost' : 'primary'} disabled={busy || !pw} onClick={unlock}>{t('lock.unlock')}</Button>
        </> : <button type="button" className="auth-link" onClick={() => setUsePw(true)}>{t('lock.pw')}</button>}
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="auth-link" onClick={signOut}>{t('lock.out')}</button>
      </Card>
    </div>
  );
}

function Toasts() {
  const a = useAccount();
  return a.toast ? <div key={a.toast.n} className="toast-bar" role="status">{a.toast.msg}</div> : null;
}

/** Decides what to show: sign-in (website), the app (signed in / Claude / dev-local), lock screen, first-run prompts. */
export default function Gate() {
  const a = useAccount(), { t } = useT();
  setSayer(t);
  useEffect(() => { void initAccount(); }, []);
  if (a.status === 'local') return <App />;
  if (a.status === 'checking') return <Splash text={t('auth.checking')} />;
  if (a.status === 'out' || a.status === 'offline') return <><Login />{a.status === 'offline' && <div className="center" style={{ position: 'fixed', bottom: 16, left: 0, right: 0, zIndex: 5 }}><Button onClick={() => void initAccount()}>{t('auth.retry')}</Button></div>}</>;
  if (a.offer) return (
    <div className="auth"><div className="aurora" aria-hidden /><Card className="auth-card">
      <Mascot mood="happy" size={100} /><H>{t('move.title')}</H><p>{t('move.body')}</p>
      <Button big onClick={() => void resolveOffer(true)}>{t('move.yes')}</Button><Button big kind="ghost" onClick={() => void resolveOffer(false)}>{t('move.no')}</Button>
    </Card></div>
  );
  if (!a.ready) return <Splash text={t('auth.working')} />;
  return (
    <>
      <App />
      {a.bioPrompt && !a.locked && (
        <div className="modal-bg" onClick={declineBio}><div className="modal" role="dialog" aria-modal="true" aria-label={t('bio.title')} onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
          <Mascot mood="celebrate" size={90} tappable={false} /><H>{t('bio.title')}</H><p className="muted">{t('bio.body')}</p>
          <Button big onClick={() => void acceptBio()}>🫆 {t('bio.yes')}</Button><Button big kind="ghost" onClick={declineBio}>{t('bio.later')}</Button>
        </div></div>
      )}
      {a.locked && <LockScreen />}
      <Toasts />
    </>
  );
}

