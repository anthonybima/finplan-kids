/**
 * FinPlan Kids server (zero npm dependencies, Node 22 `node:sqlite`): email + password accounts, WebAuthn passkeys
 * (Face ID / Touch ID / fingerprint / Windows Hello), one JSON data copy per account. Listens on :8080 (behind Caddy).
 *
 *   POST /api/signup {email,key}            POST /api/login {email,key}        POST /api/logout   POST /api/logout-all
 *   GET  /api/me                            POST /api/password {key,newKey}    (other sessions are signed out)
 *   GET  /api/data → {json,rev}             PUT  /api/data {json,rev} (409 on stale rev, max 5 MB)
 *   POST /api/passkey/register/options|verify (signed in)   POST /api/passkey/login/options|verify
 *   GET  /api/passkeys                      DELETE /api/passkeys/:id           GET /api/health
 *
 * `key` = PBKDF2-SHA256 login key derived in the browser: the raw password never reaches the server. It is hashed again here (scrypt).
 * Env: DATA_DIR (/data) PORT (8080) PUBLIC_URL (https://finplankids.bimabearing.cloud) SIGNUP=open|closed|first (open)
 *      ALLOWED_EMAILS=a@x.com,b@y.com  TRUST_PROXY=1 (read the client IP from X-Client-IP set by Caddy)  RATE_* (tests)
 */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

process.umask(0o077);
const DATA = process.env.DATA_DIR || '/data';
const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_URL = (process.env.PUBLIC_URL || 'https://finplankids.bimabearing.cloud').replace(/\/+$/, '');
const RP_ID = new URL(PUBLIC_URL).hostname;
const RP_NAME = 'FinPlan Kids';
const SIGNUP = (process.env.SIGNUP || 'open').toLowerCase();
const ALLOWED = (process.env.ALLOWED_EMAILS || '').split(/[,;\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const AUTH_MAX = Number(process.env.RATE_AUTH_MAX) || 10, AUTH_WINDOW = 15 * 60e3;
const SIGNUP_MAX = Number(process.env.RATE_SIGNUP_MAX) || 5, SIGNUP_WINDOW = 60 * 60e3;
const LOCK_AFTER = 5, LOCK_MS = 15 * 60e3;
const ABSOLUTE_MS = 30 * 864e5, IDLE_MS = (Number(process.env.SESSION_IDLE_MIN) || 15) * 60e3; // signed out after 15 min without activity
const MAX_DATA = 5 * 1024 * 1024;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const COOKIE = 'fk_session';

/* ------------------------------------------------------------------ storage */
await fs.mkdir(DATA, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(path.join(DATA, 'kids.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created TEXT NOT NULL, failed INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0, pw_changed TEXT);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created INTEGER NOT NULL, last_seen INTEGER NOT NULL, ua TEXT, ip TEXT);
CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, public_key_jwk TEXT NOT NULL, alg INTEGER NOT NULL, sign_count INTEGER NOT NULL DEFAULT 0, transports TEXT, name TEXT, created TEXT NOT NULL, last_used TEXT);
CREATE TABLE IF NOT EXISTS user_data (uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, json TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, updated TEXT);
CREATE TABLE IF NOT EXISTS audit (uid TEXT, event TEXT NOT NULL, ip TEXT, ts TEXT NOT NULL);`);
const st = new Map();
const prep = (sql) => { let s = st.get(sql); if (!s) st.set(sql, (s = db.prepare(sql))); return s; };
const one = (sql, ...a) => prep(sql).get(...a);
const all = (sql, ...a) => prep(sql).all(...a);
const run = (sql, ...a) => prep(sql).run(...a);
const audit = (uid, event, ip) => run('INSERT INTO audit (uid, event, ip, ts) VALUES (?,?,?,?)', uid ?? null, event, ip ?? null, new Date().toISOString());

async function backup() {
  const dir = path.join(DATA, 'backups'); await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const f = path.join(dir, `kids-${new Date().toISOString().slice(0, 10)}.db`);
  await fs.rm(f, { force: true }); run('VACUUM INTO ?', f);
  for (const n of (await fs.readdir(dir)).filter((x) => /^kids-\d{4}-\d\d-\d\d\.db$/.test(x)).sort().slice(0, -14)) await fs.rm(path.join(dir, n), { force: true });
}
await backup().catch((e) => console.error('backup', e.message));
setInterval(() => backup().catch((e) => console.error('backup', e.message)), 864e5).unref();

/* ------------------------------------------------------------------ helpers */
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const shaBuf = (b) => crypto.createHash('sha256').update(b).digest();
const b64u = (b) => Buffer.from(b).toString('base64url');
const scrypt = (key, saltHex) => new Promise((res, rej) => crypto.scrypt(Buffer.from(key, 'hex'), Buffer.from(saltHex, 'hex'), 32, SCRYPT, (e, b) => (e ? rej(e) : res(b))));
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const DUMMY_HASH = crypto.randomBytes(32);
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,185}\.[^\s@]{2,}$/;
const KEY = /^[a-f0-9]{64}$/;
class HttpError extends Error { constructor(status, msg, extra = {}) { super(msg); this.status = status; this.extra = extra; } }
const GENERIC = 'Email or password is wrong';

const buckets = new Map(); // key → {n, reset}
/** Counts one hit; returns seconds to wait when over the limit, else 0. */
function hit(key, max, windowMs) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || b.reset < now) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.n++; return b.n > max ? Math.ceil((b.reset - now) / 1000) : 0;
}
const tooMany = (secs) => new HttpError(429, 'Too many attempts. Please wait and try again.', { retry: Math.max(1, secs) });
const unknownFails = new Map(); // email → {n, until}: lockout bookkeeping for emails without an account (no enumeration)
const challenges = new Map(); // challenge → {kind, uid, exp}
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  for (const [k, c] of challenges) if (c.exp < now) challenges.delete(k);
  for (const [k, f] of unknownFails) if (f.until < now && now - (f.at || 0) > LOCK_MS) unknownFails.delete(k);
  run('DELETE FROM sessions WHERE created<? OR last_seen<?', now - ABSOLUTE_MS, now - IDLE_MS);
}, 10 * 60e3).unref();

const ipOf = (req) => (TRUST_PROXY && String(req.headers['x-client-ip'] || '').trim()) || req.socket.remoteAddress || '';
const cookieOf = (req) => { const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{20,100})`).exec(req.headers.cookie || ''); return m && m[1]; };
const sessionCookie = (token, maxAge) => `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/api; Max-Age=${maxAge}`;

function send(res, status, body, extra = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...extra });
  res.end(JSON.stringify(body));
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}
async function json(req, limit = 16 * 1024) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) throw new HttpError(415, 'JSON only');
  let v; try { v = JSON.parse(await readBody(req, limit)); } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, 'Bad JSON'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'Bad request');
  return v;
}

/* ------------------------------------------------------------------ sessions */
function startSession(req, res, uid) {
  const old = cookieOf(req); if (old) run('DELETE FROM sessions WHERE token_hash=?', sha(old)); // rotate
  const token = crypto.randomBytes(32).toString('base64url'), now = Date.now();
  run('INSERT INTO sessions (token_hash, uid, created, last_seen, ua, ip) VALUES (?,?,?,?,?,?)', sha(token), uid, now, now, String(req.headers['user-agent'] || '').slice(0, 200), ipOf(req));
  res.setHeader('Set-Cookie', sessionCookie(token, ABSOLUTE_MS / 1000));
}
function me(req) {
  const t = cookieOf(req); if (!t) throw new HttpError(401, 'Signed out');
  const h = sha(t), now = Date.now();
  const s = one('SELECT s.created, s.last_seen, s.uid, u.email FROM sessions s JOIN users u ON u.id=s.uid WHERE s.token_hash=?', h);
  if (!s || now - s.created > ABSOLUTE_MS || now - s.last_seen > IDLE_MS) { if (s) run('DELETE FROM sessions WHERE token_hash=?', h); throw new HttpError(401, 'Signed out'); }
  if (now - s.last_seen > 60e3) run('UPDATE sessions SET last_seen=? WHERE token_hash=?', now, h);
  return { uid: s.uid, email: s.email, hash: h };
}

/* ------------------------------------------------------------------ accounts */
const signupAllowed = (email) => (ALLOWED.length ? ALLOWED.includes(email) : SIGNUP === 'open' ? true : SIGNUP === 'first' ? one('SELECT COUNT(*) AS n FROM users').n === 0 : false);
const parseCreds = (b) => {
  const email = String(b.email ?? '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) throw new HttpError(400, 'Enter a valid email');
  if (typeof b.key !== 'string' || !KEY.test(b.key)) throw new HttpError(400, 'Bad request');
  return { email, key: b.key };
};
async function hashKey(key) { const salt = crypto.randomBytes(16).toString('hex'); return { salt, hash: (await scrypt(key, salt)).toString('hex') }; }

async function signup(req, res) {
  const ip = ipOf(req);
  const wait = hit(`su:${ip}`, SIGNUP_MAX, SIGNUP_WINDOW); if (wait) throw tooMany(wait);
  const { email, key } = parseCreds(await json(req));
  if (!signupAllowed(email)) throw new HttpError(403, 'New accounts are closed. Ask the owner.');
  const { salt, hash } = await hashKey(key);
  const id = crypto.randomBytes(12).toString('hex');
  try { run('INSERT INTO users (id, email, salt, hash, created) VALUES (?,?,?,?,?)', id, email, salt, hash, new Date().toISOString()); }
  catch { throw new HttpError(409, 'This email already has an account. Sign in instead.'); }
  audit(id, 'signup', ip); startSession(req, res, id);
  send(res, 200, { email, passkeys: 0 }, { 'Set-Cookie': res.getHeader('Set-Cookie') });
}

async function login(req, res) {
  const ip = ipOf(req);
  const b = await json(req);
  const email = String(b.email ?? '').trim().toLowerCase();
  const w1 = hit(`ip:${ip}`, AUTH_MAX, AUTH_WINDOW), w2 = hit(`em:${email}`, AUTH_MAX, AUTH_WINDOW);
  if (w1 || w2) throw tooMany(Math.max(w1, w2));
  if (!EMAIL.test(email) || typeof b.key !== 'string' || !KEY.test(b.key)) throw new HttpError(401, GENERIC);
  const u = one('SELECT id, salt, hash, failed, locked_until FROM users WHERE email=?', email);
  const now = Date.now();
  const lockedUntil = u ? u.locked_until : (unknownFails.get(email)?.until || 0);
  if (lockedUntil > now) { await scrypt(b.key, DUMMY_SALT); throw tooMany((lockedUntil - now) / 1000); } // locked: no password check at all
  const got = await scrypt(b.key, u ? u.salt : DUMMY_SALT);
  const want = u ? Buffer.from(u.hash, 'hex') : DUMMY_HASH;
  const ok = crypto.timingSafeEqual(got, want) && !!u;
  if (!ok) {
    if (u) {
      const failed = u.failed + 1, lock = failed >= LOCK_AFTER ? now + LOCK_MS : 0;
      run('UPDATE users SET failed=?, locked_until=? WHERE id=?', failed, lock, u.id); audit(u.id, lock ? 'login.locked' : 'login.fail', ip);
    } else { const f = unknownFails.get(email) || { n: 0, until: 0 }; f.n++; f.at = now; if (f.n >= LOCK_AFTER) f.until = now + LOCK_MS; unknownFails.set(email, f); }
    throw new HttpError(401, GENERIC);
  }
  run('UPDATE users SET failed=0, locked_until=0 WHERE id=?', u.id);
  audit(u.id, 'login.ok', ip); startSession(req, res, u.id);
  send(res, 200, { email, passkeys: one('SELECT COUNT(*) AS n FROM passkeys WHERE uid=?', u.id).n }, { 'Set-Cookie': res.getHeader('Set-Cookie') });
}

async function changePassword(req, res, s) {
  const b = await json(req);
  if (typeof b.key !== 'string' || !KEY.test(b.key) || typeof b.newKey !== 'string' || !KEY.test(b.newKey)) throw new HttpError(400, 'Bad request');
  const w = hit(`pw:${s.uid}`, 5, AUTH_WINDOW); if (w) throw tooMany(w);
  const u = one('SELECT salt, hash FROM users WHERE id=?', s.uid);
  if (!crypto.timingSafeEqual(await scrypt(b.key, u.salt), Buffer.from(u.hash, 'hex'))) throw new HttpError(401, 'Current password is wrong');
  const { salt, hash } = await hashKey(b.newKey);
  run('UPDATE users SET salt=?, hash=?, pw_changed=?, failed=0, locked_until=0 WHERE id=?', salt, hash, new Date().toISOString(), s.uid);
  run('DELETE FROM sessions WHERE uid=? AND token_hash<>?', s.uid, s.hash); // every other device is signed out
  audit(s.uid, 'password.change', ipOf(req)); send(res, 200, { ok: true });
}

/* ------------------------------------------------------------------ data */
function getData(res, s) { const d = one('SELECT json, rev FROM user_data WHERE uid=?', s.uid); send(res, 200, d ? { json: d.json, rev: d.rev } : { json: null, rev: 0 }); }
async function putData(req, res, s) {
  const b = await json(req, MAX_DATA + 4096);
  if (typeof b.json !== 'string' || Buffer.byteLength(b.json) > MAX_DATA) throw new HttpError(413, 'Too large');
  if (!Number.isInteger(b.rev) || b.rev < 0) throw new HttpError(400, 'Bad request');
  try { const v = JSON.parse(b.json); if (!v || typeof v !== 'object') throw 0; } catch { throw new HttpError(400, 'Bad data'); }
  db.exec('BEGIN IMMEDIATE');
  try {
    const cur = one('SELECT rev FROM user_data WHERE uid=?', s.uid)?.rev ?? 0;
    if (cur !== b.rev) { db.exec('ROLLBACK'); return send(res, 409, { error: 'Changed elsewhere', rev: cur }); }
    run('INSERT INTO user_data (uid, json, rev, updated) VALUES (?,?,?,?) ON CONFLICT(uid) DO UPDATE SET json=excluded.json, rev=excluded.rev, updated=excluded.updated', s.uid, b.json, cur + 1, new Date().toISOString());
    db.exec('COMMIT'); send(res, 200, { rev: cur + 1 });
  } catch (e) { try { db.exec('ROLLBACK'); } catch { /* already closed */ } throw e; }
}

/* ------------------------------------------------------------------ WebAuthn */
/** Minimal CBOR decoder (what attestationObject and COSE keys need). Returns {v, n} = value + bytes consumed. */
function cbor(buf, o = 0) {
  if (o >= buf.length) throw new Error('cbor eof');
  const ib = buf[o++], major = ib >> 5, ai = ib & 31;
  let len = ai;
  if (ai === 24) len = buf[o++]; else if (ai === 25) { len = buf.readUInt16BE(o); o += 2; } else if (ai === 26) { len = buf.readUInt32BE(o); o += 4; }
  else if (ai === 27) { len = Number(buf.readBigUInt64BE(o)); o += 8; } else if (ai > 27 && major !== 7) throw new Error('cbor indefinite');
  const take = (n) => { if (o + n > buf.length) throw new Error('cbor eof'); const r = buf.subarray(o, o + n); o += n; return r; };
  if (major === 0) return { v: len, n: o };
  if (major === 1) return { v: -1 - len, n: o };
  if (major === 2) return { v: Buffer.from(take(len)), n: o };
  if (major === 3) return { v: take(len).toString('utf8'), n: o };
  if (major === 4) { const a = []; for (let i = 0; i < len; i++) { const r = cbor(buf, o); a.push(r.v); o = r.n; } return { v: a, n: o }; }
  if (major === 5) { const m = new Map(); for (let i = 0; i < len; i++) { const k = cbor(buf, o); const v = cbor(buf, k.n); m.set(k.v, v.v); o = v.n; } return { v: m, n: o }; }
  if (major === 7) { if (ai === 20) return { v: false, n: o }; if (ai === 21) return { v: true, n: o }; if (ai === 22 || ai === 23) return { v: null, n: o }; }
  throw new Error('cbor type');
}
const FLAG_UP = 0x01, FLAG_UV = 0x04, FLAG_AT = 0x40;
const bad = (why) => new HttpError(400, 'Biometric sign-in could not be verified', { why });
function clientData(b64, type, ch) {
  let cd; try { cd = JSON.parse(Buffer.from(String(b64), 'base64url').toString('utf8')); } catch { throw bad('clientData'); }
  if (cd.type !== type) throw bad('type');
  if (cd.origin !== PUBLIC_URL) throw bad('origin');
  if (typeof cd.challenge !== 'string' || cd.challenge !== ch) throw bad('challenge');
  return cd;
}
function takeChallenge(b64, kind, uid) { // single use
  let cd; try { cd = JSON.parse(Buffer.from(String(b64), 'base64url').toString('utf8')); } catch { throw bad('clientData'); }
  const c = challenges.get(cd.challenge); challenges.delete(cd.challenge);
  if (!c || c.kind !== kind || c.exp < Date.now() || (uid && c.uid !== uid)) throw bad('challenge');
  return { ch: cd.challenge, uid: c.uid };
}
function newChallenge(kind, uid) { const ch = crypto.randomBytes(32).toString('base64url'); challenges.set(ch, { kind, uid, exp: Date.now() + 5 * 60e3 }); return ch; }
function checkAuthData(ad, needAT) {
  if (ad.length < 37) throw bad('authData');
  if (!ad.subarray(0, 32).equals(shaBuf(RP_ID))) throw bad('rpId');
  const flags = ad[32];
  if (!(flags & FLAG_UP) || !(flags & FLAG_UV)) throw bad('flags'); // user presence + verification (biometric / device PIN) required
  if (needAT && !(flags & FLAG_AT)) throw bad('flags');
  return { flags, counter: ad.readUInt32BE(33) };
}
function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7 && m.get(-1) === 1) { const x = m.get(-2), y = m.get(-3); if (x?.length !== 32 || y?.length !== 32) throw bad('key'); return { alg: -7, jwk: { kty: 'EC', crv: 'P-256', x: b64u(x), y: b64u(y) } }; }
  if (kty === 3 && alg === -257) { const n = m.get(-1), e = m.get(-2); if (!n || !e || n.length < 256) throw bad('key'); return { alg: -257, jwk: { kty: 'RSA', n: b64u(n), e: b64u(e) } }; }
  throw bad('alg');
}
function registerOptions(res, s) {
  const existing = all('SELECT id, transports FROM passkeys WHERE uid=?', s.uid);
  if (existing.length >= 10) throw new HttpError(400, 'Too many passkeys. Remove one first.');
  send(res, 200, {
    challenge: newChallenge('create', s.uid), rp: { id: RP_ID, name: RP_NAME },
    user: { id: b64u(Buffer.from(s.uid, 'hex')), name: s.email, displayName: s.email },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
    hints: ['client-device'], attestation: 'none', timeout: 300000,
    excludeCredentials: existing.map((p) => ({ type: 'public-key', id: p.id, transports: p.transports ? JSON.parse(p.transports) : undefined })),
  });
}
async function registerVerify(req, res, s) {
  const b = await json(req, 64 * 1024); const r = b.response || {};
  if (typeof b.id !== 'string' || !/^[A-Za-z0-9_-]{16,1024}$/.test(b.id)) throw bad('id');
  const { ch } = takeChallenge(r.clientDataJSON, 'create', s.uid);
  clientData(r.clientDataJSON, 'webauthn.create', ch);
  let att; try { att = cbor(Buffer.from(String(r.attestationObject), 'base64url')).v; } catch { throw bad('cbor'); }
  if (!(att instanceof Map) || att.get('fmt') !== 'none' || !Buffer.isBuffer(att.get('authData'))) throw bad('attestation');
  const ad = att.get('authData'); const { counter } = checkAuthData(ad, true);
  if (ad.length < 55) throw bad('authData');
  const idLen = ad.readUInt16BE(53); const credId = ad.subarray(55, 55 + idLen);
  if (credId.length !== idLen || b64u(credId) !== b.id) throw bad('credId');
  let key; try { key = cbor(ad, 55 + idLen).v; } catch { throw bad('cose'); }
  if (!(key instanceof Map)) throw bad('cose');
  const { alg, jwk } = coseToJwk(key);
  if (one('SELECT 1 FROM passkeys WHERE id=?', b.id)) throw new HttpError(409, 'This passkey is already registered');
  const transports = Array.isArray(r.transports) ? r.transports.filter((t) => typeof t === 'string').slice(0, 6) : [];
  const name = String(b.name || 'Passkey').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) || 'Passkey';
  run('INSERT INTO passkeys (id, uid, public_key_jwk, alg, sign_count, transports, name, created) VALUES (?,?,?,?,?,?,?,?)', b.id, s.uid, JSON.stringify(jwk), alg, counter, JSON.stringify(transports), name, new Date().toISOString());
  audit(s.uid, 'passkey.add', ipOf(req)); send(res, 200, { ok: true, id: b.id });
}
function loginOptions(req, res) {
  const w = hit(`pk:${ipOf(req)}`, AUTH_MAX * 3, AUTH_WINDOW); if (w) throw tooMany(w);
  send(res, 200, { challenge: newChallenge('get', null), rpId: RP_ID, allowCredentials: [], userVerification: 'required', timeout: 300000 });
}
async function loginVerify(req, res) {
  const ip = ipOf(req);
  const w = hit(`pk:${ip}`, AUTH_MAX * 3, AUTH_WINDOW); if (w) throw tooMany(w);
  const b = await json(req, 64 * 1024); const r = b.response || {};
  const fail = (why, uid) => { audit(uid, `passkey.fail.${why}`, ip); return new HttpError(401, 'Biometric sign-in failed. Use your password.'); };
  if (typeof b.id !== 'string' || !/^[A-Za-z0-9_-]{16,1024}$/.test(b.id)) throw fail('id');
  const pk = one('SELECT * FROM passkeys WHERE id=?', b.id);
  let ch; try { ch = takeChallenge(r.clientDataJSON, 'get').ch; } catch { throw fail('challenge', pk?.uid); }
  if (!pk) throw fail('unknown');
  let ad, sig;
  try {
    clientData(r.clientDataJSON, 'webauthn.get', ch);
    ad = Buffer.from(String(r.authenticatorData), 'base64url'); sig = Buffer.from(String(r.signature), 'base64url');
    var { counter } = checkAuthData(ad, false);
  } catch (e) { throw fail(e.extra?.why || 'bad', pk.uid); }
  if (r.userHandle) { const uh = Buffer.from(String(r.userHandle), 'base64url'); if (!uh.equals(Buffer.from(pk.uid, 'hex'))) throw fail('handle', pk.uid); }
  const signed = Buffer.concat([ad, shaBuf(Buffer.from(String(r.clientDataJSON), 'base64url'))]);
  let valid = false;
  try { valid = crypto.verify('sha256', signed, pk.alg === -7 ? { key: JSON.parse(pk.public_key_jwk), format: 'jwk', dsaEncoding: 'der' } : { key: JSON.parse(pk.public_key_jwk), format: 'jwk' }, sig); } catch { valid = false; }
  if (!valid) throw fail('signature', pk.uid);
  if ((counter !== 0 || pk.sign_count !== 0) && counter <= pk.sign_count) throw fail('counter', pk.uid); // cloned authenticator?
  run('UPDATE passkeys SET sign_count=?, last_used=? WHERE id=?', counter, new Date().toISOString(), pk.id);
  const u = one('SELECT id, email FROM users WHERE id=?', pk.uid);
  audit(u.id, 'login.passkey', ip); startSession(req, res, u.id);
  send(res, 200, { email: u.email, passkeys: one('SELECT COUNT(*) AS n FROM passkeys WHERE uid=?', u.id).n }, { 'Set-Cookie': res.getHeader('Set-Cookie') });
}

/* ------------------------------------------------------------------ routing */
async function handle(req, res) {
  const url = new URL(req.url, 'http://x'), p = url.pathname, m = req.method;
  if (!p.startsWith('/api/')) throw new HttpError(404, 'Not found');
  if (m !== 'GET' && m !== 'HEAD') { // CSRF: SameSite=Strict cookie + custom header + exact Origin
    if (req.headers['x-fk'] !== '1' || req.headers.origin !== PUBLIC_URL) throw new HttpError(403, 'Forbidden');
  }
  if (p === '/api/health' && m === 'GET') return send(res, 200, { ok: true });
  if (m === 'POST' && p === '/api/signup') return signup(req, res);
  if (m === 'POST' && p === '/api/login') return login(req, res);
  if (m === 'POST' && p === '/api/passkey/login/options') return loginOptions(req, res);
  if (m === 'POST' && p === '/api/passkey/login/verify') return loginVerify(req, res);
  const s = me(req); // everything below needs a signed-in session
  if (m === 'GET' && p === '/api/me') return send(res, 200, { email: s.email, passkeys: one('SELECT COUNT(*) AS n FROM passkeys WHERE uid=?', s.uid).n });
  if (m === 'POST' && p === '/api/logout') { run('DELETE FROM sessions WHERE token_hash=?', s.hash); audit(s.uid, 'logout', ipOf(req)); return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) }); }
  if (m === 'POST' && p === '/api/logout-all') { run('DELETE FROM sessions WHERE uid=?', s.uid); audit(s.uid, 'logout.all', ipOf(req)); return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) }); }
  if (m === 'POST' && p === '/api/password') return changePassword(req, res, s);
  if (m === 'GET' && p === '/api/data') return getData(res, s);
  if (m === 'PUT' && p === '/api/data') return putData(req, res, s);
  if (m === 'POST' && p === '/api/passkey/register/options') return registerOptions(res, s);
  if (m === 'POST' && p === '/api/passkey/register/verify') return registerVerify(req, res, s);
  if (m === 'GET' && p === '/api/passkeys') return send(res, 200, all('SELECT id, name, created, last_used FROM passkeys WHERE uid=? ORDER BY created', s.uid));
  let mm;
  if (m === 'DELETE' && (mm = /^\/api\/passkeys\/([A-Za-z0-9_-]{16,1024})$/.exec(p))) {
    const r = run('DELETE FROM passkeys WHERE id=? AND uid=?', mm[1], s.uid);
    if (!r.changes) throw new HttpError(404, 'Not found'); audit(s.uid, 'passkey.remove', ipOf(req)); return send(res, 200, { ok: true });
  }
  throw new HttpError(404, 'Not found');
}

http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    if (res.headersSent) return res.end();
    if (e instanceof HttpError) {
      const extra = e.extra?.retry ? { 'Retry-After': String(e.extra.retry) } : {};
      return send(res, e.status, { error: e.message, ...(e.extra?.retry ? { retry: e.extra.retry } : {}) }, extra);
    }
    console.error('error', req.method, String(req.url).split('?')[0], e.message); // never the body
    send(res, 500, { error: 'Server error' });
  });
}).listen(PORT, () => console.log(`FinPlan Kids server on :${PORT} · ${RP_ID} · sign-up: ${ALLOWED.length ? 'allow-list' : SIGNUP}`));
