import { useEffect, useState } from 'react';
import { Mascot } from '../components/Mascot';
import { Button, Card, Chips, Field } from '../components/ui';
import { ApiError, signIn, signInWithPasskey, signUp, useAccount, continueLocal } from '../lib/account';
import { LANGS, type Lang } from '../lib/money';
import { passwordOk, passwordRules, passwordStrength } from '../lib/passwords';
import { actions, useApp } from '../lib/store';
import { useT } from '../lib/useT';

const LANG_LABEL: Record<Lang, string> = { id: '🇮🇩 Indonesia', en: '🇬🇧 English', zh: '🇨🇳 中文' };
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,185}\.[^\s@]{2,}$/;

export function PwField({ label, value, onChange, autoComplete, onEnter }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; onEnter?: () => void }) {
  const [show, setShow] = useState(false), { t } = useT();
  return (
    <Field label={label}>
      <div className="pw-wrap">
        <input type={show ? 'text' : 'password'} value={value} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter?.()} />
        <button type="button" className="pw-eye" aria-label={t(show ? 'auth.hide' : 'auth.show')} onClick={() => setShow(!show)}>{show ? '🙈' : '👀'}</button>
      </div>
    </Field>
  );
}

/** Live rules + strength meter for a new password. */
export function PwRules({ pw, email }: { pw: string; email: string }) {
  const { t } = useT(), s = passwordStrength(pw, email);
  return (
    <>
      <ul className="rules" aria-live="polite">{passwordRules(pw, email).map((r) => <li key={r.id} className={r.ok ? 'ok' : ''}><i>{r.ok ? '✓' : ''}</i>{t('pw.' + (r.id === 'len' ? 'len' : r.id))}</li>)}</ul>
      <div className="meter" data-s={s} aria-hidden>{[1, 2, 3].map((n) => <i key={n} className={s >= n ? 'on' : ''} />)}</div>
      <small>{pw ? t('pw.s' + s) : t('pw.hint')}</small>
    </>
  );
}

/** Turn an API failure into a friendly line in the current language. */
export function errText(e: unknown, t: (k: string, p?: Record<string, string | number>) => string): string {
  if (!(e instanceof ApiError)) return t('bio.signinFailed');
  if (e.status === 0 || e.status >= 500) return t('auth.offline');
  if (e.status === 429) return t('auth.waitMin', { m: Math.max(1, Math.ceil(e.retry / 60)) });
  if (e.status === 403) return t('auth.closed');
  if (e.status === 409) return t('auth.exists');
  if (e.status === 400) return t('auth.badEmail');
  return t('auth.wrong');
}

export default function Login() {
  const { t } = useT(), { g, theme } = useApp(), a = useAccount();
  const [mode, setMode] = useState<'in' | 'up'>('in'), [email, setEmail] = useState(''), [pw, setPw] = useState(''), [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [forgot, setForgot] = useState(false);
  const up = mode === 'up', mail = email.trim().toLowerCase();
  const go = async (fn: () => Promise<void>) => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(errText(e, t)); } setBusy(false); };
  const submit = () => {
    if (busy) return;
    if (!EMAIL.test(mail)) return setErr(t('auth.badEmail'));
    if (up) { if (!passwordOk(pw, mail)) return setErr(t('pw.weak')); if (pw !== pw2) return setErr(t('auth.mismatch')); }
    if (!pw) return;
    void go(() => (up ? signUp(mail, pw) : signIn(mail, pw)));
  };
  useEffect(() => { try { if (sessionStorage.getItem('fk_idle_out')) { sessionStorage.removeItem('fk_idle_out'); setErr(t('auth.idleOut')); } } catch { /* */ } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (a.status === 'offline') setErr(t('auth.offline')); }, [a.status]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="auth">
      <div className="aurora" aria-hidden />
      <Card className="auth-card">
        <div className="auth-sw"><Chips<Lang> value={g.lang} onChange={(l) => actions.setG({ lang: l })} options={LANGS.map((l) => ({ v: l, label: LANG_LABEL[l] }))} /></div>
        <Mascot mood={busy ? 'thinking' : err ? 'worried' : 'wave'} size={theme.mascot === 'none' ? 64 : 110} />
        <h1>{t('app.name')}</h1>
        <p className="muted">{up ? t('auth.welcomeNew') : t('auth.welcome')}</p>
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
          <Field label={t('auth.email')}><input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <PwField label={t('auth.password')} value={pw} onChange={setPw} autoComplete={up ? 'new-password' : 'current-password'} onEnter={submit} />
          {up && <><PwRules pw={pw} email={mail} /><PwField label={t('auth.confirm')} value={pw2} onChange={setPw2} autoComplete="new-password" onEnter={submit} /></>}
          {err && <p className="err" role="alert">{err}</p>}
          <Button big type="submit" disabled={busy || !email || !pw}>{busy ? t('auth.working') : up ? t('auth.create') : t('auth.signin')}</Button>
        </form>
        {!up && a.bioSupported && (
          <>
            <p className="muted" style={{ margin: '12px 0 0' }}>{t('auth.or')}</p>
            <Button kind="ghost" big disabled={busy} onClick={() => go(signInWithPasskey)}>🫆 {t('auth.bioBtn')}</Button>
          </>
        )}
        {!up && <div><button type="button" className="auth-link" onClick={() => setForgot(!forgot)}>{t('auth.forgot')}</button>{forgot && <div className="auth-note">{t('auth.forgotNote')}</div>}</div>}
        <div><button type="button" className="auth-link" onClick={() => { setMode(up ? 'in' : 'up'); setErr(''); setPw(''); setPw2(''); }}>{up ? t('auth.toSignin') : t('auth.toCreate')}</button></div>
        {import.meta.env.DEV && <div><button type="button" className="auth-link" onClick={continueLocal}>{t('auth.local')}</button></div>}
      </Card>
    </div>
  );
}
