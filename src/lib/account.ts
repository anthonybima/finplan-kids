import { useSyncExternalStore } from 'react';
import { inClaude } from './claude';
import { applyRemote, hasLocalData, localOwner, serialize, setLocalOwner, subscribeStore, wipeLocal } from './store';

/**
 * Accounts: email + password (the server only gets a PBKDF2-derived login key), WebAuthn passkeys (Face ID / fingerprint),
 * server copy of the data with revision checks, and the app lock. Inside Claude artifacts there is no server: local mode.
 */
export type Status = 'checking' | 'out' | 'in' | 'local' | 'offline';
export interface Passkey { id: string; name: string; created: string; last_used: string | null }
export interface Toast { msg: string; n: number }
interface Acct { status: Status; email: string; passkeys: number; locked: boolean; ready: boolean; offer: boolean; bioPrompt: boolean; bioSupported: boolean; toast: Toast | null }

let A: Acct = { status: inClaude() ? 'local' : 'checking', email: '', passkeys: 0, locked: false, ready: false, offer: false, bioPrompt: false, bioSupported: false, toast: null };
const subs = new Set<() => void>();
const upd = (p: Partial<Acct>) => { A = { ...A, ...p }; subs.forEach((f) => f()); };
export const useAccount = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => A);
export const getAccount = () => A;
export const toast = (msg: string) => upd({ toast: { msg, n: (A.toast?.n ?? 0) + 1 } });
/** Strings the UI translates (account.ts has no t()): set by the gate. */
let say: (k: string) => string = (k) => k;
export const setSayer = (f: (k: string) => string) => { say = f; };

/* ------------------------------------------------------------------ api */
export class ApiError extends Error { constructor(public status: number, message: string, public retry = 0, public body: any = null) { super(message); } }
export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(path, { method, credentials: 'same-origin', headers: { 'X-FK': '1', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, 'offline'); }
  let j: any = null; try { j = await r.json(); } catch { /* not JSON (e.g. dev server down) */ }
  if (!r.ok) throw new ApiError(r.status, j?.error || `HTTP ${r.status}`, Number(r.headers.get('Retry-After')) || j?.retry || 0, j);
  return j as T;
}

/* ------------------------------------------------------------------ login key */
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** PBKDF2-SHA256, 600k rounds, salt "finplan-kids:"+email → 64 hex chars. The password itself never leaves the device. */
export async function deriveKey(email: string, password: string): Promise<string> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt: new TextEncoder().encode('finplan-kids:' + email.trim().toLowerCase()) }, base, 256));
}

/* ------------------------------------------------------------------ passkeys (WebAuthn) */
const toBuf = (s: string) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const toB64u = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function detectBiometric(): Promise<boolean> {
  try { return typeof PublicKeyCredential !== 'undefined' && !!navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}
const deviceName = () => { const ua = navigator.userAgent; const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''; const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''; return [br, os].filter(Boolean).join(' · ') || say('bio.device'); };

export async function addPasskey(): Promise<void> {
  const o = await api('POST', '/api/passkey/register/options', {});
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: toBuf(o.challenge), rp: o.rp, user: { id: toBuf(o.user.id), name: o.user.name, displayName: o.user.displayName },
    pubKeyCredParams: o.pubKeyCredParams, authenticatorSelection: o.authenticatorSelection, attestation: 'none', timeout: o.timeout,
    excludeCredentials: (o.excludeCredentials as any[]).map((c) => ({ ...c, id: toBuf(c.id) })), hints: o.hints,
  } as PublicKeyCredentialCreationOptions }) as PublicKeyCredential | null;
  if (!cred) throw new Error('cancelled');
  const r = cred.response as AuthenticatorAttestationResponse;
  await api('POST', '/api/passkey/register/verify', { id: cred.id, name: deviceName(), response: { clientDataJSON: toB64u(r.clientDataJSON), attestationObject: toB64u(r.attestationObject), transports: r.getTransports?.() ?? [] } });
  upd({ passkeys: A.passkeys + 1 });
}
/** Biometric assertion (no email needed: discoverable credentials). Returns the signed-in email; the server rotates the session. */
async function assertPasskey(): Promise<string> {
  const o = await api('POST', '/api/passkey/login/options', {});
  const cred = await navigator.credentials.get({ publicKey: { challenge: toBuf(o.challenge), rpId: o.rpId, allowCredentials: [], userVerification: 'required', timeout: o.timeout } }) as PublicKeyCredential | null;
  if (!cred) throw new Error('cancelled');
  const r = cred.response as AuthenticatorAssertionResponse;
  const res = await api('POST', '/api/passkey/login/verify', { id: cred.id, response: { clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature), userHandle: r.userHandle ? toB64u(r.userHandle) : undefined } });
  return res.email as string;
}
export const listPasskeys = () => api<Passkey[]>('GET', '/api/passkeys');
export async function removePasskey(id: string) { await api('DELETE', `/api/passkeys/${id}`); upd({ passkeys: Math.max(0, A.passkeys - 1) }); }

/* ------------------------------------------------------------------ session */
export async function initAccount() {
  if (A.status === 'local') return;
  upd({ bioSupported: await detectBiometric() });
  upd({ status: 'checking' });
  try { const me = await api('GET', '/api/me'); await enter(me.email, me.passkeys, false); }
  catch (e) { upd({ status: e instanceof ApiError && e.status === 401 ? 'out' : 'offline' }); }
}
/** Dev only (npm run dev without a server): skip the account. */
export const continueLocal = () => { if (import.meta.env.DEV) upd({ status: 'local' }); };

async function enter(email: string, passkeys: number, viaPassword: boolean) {
  upd({ status: 'in', email, passkeys, locked: false, ready: false, offer: false });
  const declined = (() => { try { return localStorage.getItem('fpk:bioNo:' + email) === '1'; } catch { return false; } })();
  await loadAccountData(email);
  startLockWatch();
  if (viaPassword && A.bioSupported && passkeys === 0 && !declined) upd({ bioPrompt: true });
}
export async function signIn(email: string, password: string) {
  const r = await api('POST', '/api/login', { email, key: await deriveKey(email, password) });
  await enter(r.email, r.passkeys, true);
}
export async function signUp(email: string, password: string) {
  const r = await api('POST', '/api/signup', { email, key: await deriveKey(email, password) });
  await enter(r.email, r.passkeys, true);
}
export async function signInWithPasskey() { const email = await assertPasskey(); const me = await api('GET', '/api/me'); await enter(email, me.passkeys, false); }
export function declineBio() { try { localStorage.setItem('fpk:bioNo:' + A.email, '1'); } catch { /* */ } upd({ bioPrompt: false }); }
export async function acceptBio() { upd({ bioPrompt: false }); try { await addPasskey(); } catch { toast(say('bio.failed')); } }
function leave() { stopSync(); stopLockWatch(); wipeLocal(); setPending(false); upd({ status: 'out', email: '', locked: false, ready: false, passkeys: 0, offer: false, bioPrompt: false }); }
export async function signOut() { try { await api('POST', '/api/logout', {}); } catch { /* cookie expires anyway */ } leave(); }
export async function signOutEverywhere() { try { await api('POST', '/api/logout-all', {}); } catch { /* */ } leave(); }
export async function changePassword(oldPw: string, newPw: string) { await api('POST', '/api/password', { key: await deriveKey(A.email, oldPw), newKey: await deriveKey(A.email, newPw) }); }
/** Parent mode can use Face ID / fingerprint too: proves it is the account owner at the device. */
export async function verifyBiometric(): Promise<boolean> {
  try { const email = await assertPasskey(); if (email === A.email) return true; await signOut(); return false; } // a different account's passkey: the session is now theirs, so leave
  catch { return false; }
}

/* ------------------------------------------------------------------ data sync (server = source of truth) */
/** Unsynced edits survive an expired session: remember the account + base revision until the server has them. */
const PENDING = 'fpk:pending';
const setPending = (on: boolean) => { try { on ? localStorage.setItem(PENDING, JSON.stringify({ email: A.email, rev })) : localStorage.removeItem(PENDING); } catch { /* */ } };
const getPending = (email: string): number | null => { try { const p = JSON.parse(localStorage.getItem(PENDING) || 'null'); return p && p.email === email ? p.rev : null; } catch { return null; } };
let rev = 0, timer: ReturnType<typeof setTimeout> | undefined, saving = false, dirty = false, suppress = false, unsub: (() => void) | undefined, onVis: (() => void) | undefined;
function pushRemote(text: string) { suppress = true; try { applyRemote(text); } finally { suppress = false; } }
async function loadAccountData(email: string) {
  let owner = localOwner();
  if (owner && owner !== email) { wipeLocal(); owner = null; } // someone else's cache
  const d = await api<{ json: string | null; rev: number }>('GET', '/api/data');
  const base = owner === email ? getPending(email) : null;
  if (d.json && base !== null) { // edits made before the session expired
    if (base === d.rev) { rev = d.rev; setLocalOwner(email); upd({ ready: true }); startSync(); dirty = true; await flush(); return; }
    try { localStorage.setItem('fpk:v1:conflict', serialize()); } catch { /* */ } // changed elsewhere meanwhile: server wins, keep a copy
    setPending(false);
  }
  if (d.json) {
    if (!owner && hasLocalData()) { try { localStorage.setItem('fpk:v1:preAccount', serialize()); } catch { /* */ } } // never lose pre-account data
    pushRemote(d.json); rev = d.rev; setLocalOwner(email); upd({ ready: true }); startSync(); return;
  }
  rev = 0;
  if (!owner && hasLocalData()) { upd({ offer: true }); return; } // ask: move this device's data?
  await firstPush(email);
}
async function firstPush(email: string) {
  try { rev = (await api<{ rev: number }>('PUT', '/api/data', { json: serialize(), rev })).rev; } catch (e) { if (!(e instanceof ApiError && e.status === 409)) throw e; await pull(); }
  setLocalOwner(email); upd({ ready: true, offer: false }); startSync();
}
export async function resolveOffer(move: boolean) { if (!move) wipeLocal(); await firstPush(A.email); }
function startSync() {
  stopSync(); dirty = false;
  unsub = subscribeStore(() => { if (suppress) return; dirty = true; setPending(true); clearTimeout(timer); timer = setTimeout(flush, 1000); });
  onVis = () => { if (document.visibilityState === 'visible') { if (dirty || saving) flush(); else void pull(true); } else if (dirty) void flush(); };
  document.addEventListener('visibilitychange', onVis);
}
function stopSync() { unsub?.(); unsub = undefined; clearTimeout(timer); if (onVis) document.removeEventListener('visibilitychange', onVis); onVis = undefined; dirty = false; saving = false; }
async function pull(onlyIfNewer = false, notify = true) {
  try {
    const d = await api<{ json: string | null; rev: number }>('GET', '/api/data');
    if (!d.json || (onlyIfNewer && d.rev <= rev) || dirty) return;
    pushRemote(d.json); rev = d.rev; if (notify) toast(say('sync.updated'));
  } catch (e) { if (e instanceof ApiError && e.status === 401) upd({ status: 'out' }); }
}
async function flush() {
  if (A.status !== 'in' || !A.ready || !dirty) return;
  if (saving) { clearTimeout(timer); timer = setTimeout(flush, 500); return; }
  saving = true; dirty = false;
  try { rev = (await api<{ rev: number }>('PUT', '/api/data', { json: serialize(), rev })).rev; if (!dirty) setPending(false); }
  catch (e) {
    if (e instanceof ApiError && e.status === 409) { dirty = false; saving = false; setPending(false); await pull(false, true); }
    else if (e instanceof ApiError && e.status === 401) { dirty = true; upd({ status: 'out' }); } // pending marker stays: pushed after the next sign-in
    else { dirty = true; toast(say('sync.fail')); clearTimeout(timer); timer = setTimeout(flush, 5000); }
  } finally { saving = false; }
}

/* ------------------------------------------------------------------ app lock + auto sign-out
   Lock after 5 min in the background (Face ID / fingerprint unlocks).
   Sign out after 15 min without activity: the server ends the session at the same time (SESSION_IDLE_MIN),
   so it also holds when the tab is closed or the phone sleeps. Activity pings the server at most every 4 min. */
const BG_MS = 5 * 60e3, IDLE_MS = 15 * 60e3, WARN_MS = IDLE_MS - 60e3, PING_MS = 4 * 60e3;
let lastActive = Date.now(), lastPing = Date.now(), warned = false, hiddenAt = 0, lockTimer: ReturnType<typeof setInterval> | undefined, lockEvents: (() => void) | undefined;
export function lockNow() { if (A.status === 'in') upd({ locked: true }); }
async function idleSignOut() {
  try { if (dirty) await flush(); } catch { /* keep going: the pending marker keeps unsynced edits for next time */ }
  try { sessionStorage.setItem('fk_idle_out', '1'); } catch { /* */ }
  await signOut();
}
function startLockWatch() {
  stopLockWatch(); lastActive = lastPing = Date.now(); warned = false;
  const act = () => {
    lastActive = Date.now(); warned = false;
    if (!A.locked && lastActive - lastPing > PING_MS) { lastPing = lastActive; api('GET', '/api/me').catch(() => {}); } // keeps the server session alive while in use
  };
  const vis = () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0; hiddenAt = 0;
    if (Date.now() - lastActive > IDLE_MS) void idleSignOut(); else if (away > BG_MS) lockNow();
  };
  for (const e of ['pointerdown', 'keydown', 'touchstart', 'wheel']) window.addEventListener(e, act, { passive: true });
  document.addEventListener('visibilitychange', vis);
  lockTimer = setInterval(() => {
    const idle = Date.now() - lastActive;
    if (idle > IDLE_MS) void idleSignOut();
    else if (idle > WARN_MS && !warned && document.visibilityState === 'visible') { warned = true; toast(say('auth.idleWarn')); }
  }, 10_000);
  lockEvents = () => { for (const e of ['pointerdown', 'keydown', 'touchstart', 'wheel']) window.removeEventListener(e, act); document.removeEventListener('visibilitychange', vis); };
}
function stopLockWatch() { clearInterval(lockTimer); lockEvents?.(); lockEvents = undefined; }
export async function unlockWithPassword(pw: string) { await api('POST', '/api/login', { email: A.email, key: await deriveKey(A.email, pw) }); lastActive = Date.now(); upd({ locked: false }); }
export async function unlockWithBiometric(): Promise<boolean> { if (!(await verifyBiometric())) return false; lastActive = Date.now(); upd({ locked: false }); return true; }
