import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ORIGIN = 'https://kids.test';
const key = (n = 'a') => crypto.createHash('sha256').update(n).digest('hex'); // stand-in for the browser's PBKDF2 login key
interface Srv { url: string; proc: ChildProcess; dir: string }
const servers: Srv[] = [];
async function startServer(env: Record<string, string> = {}): Promise<Srv> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpk-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, ['server/server.mjs'], { env: { ...process.env, DATA_DIR: dir, PORT: String(port), PUBLIC_URL: ORIGIN, TRUST_PROXY: '1', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((res, rej) => { proc.stdout!.on('data', (d) => String(d).includes('server on') && res()); proc.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('server start timeout')), 10000); });
  const s = { url: `http://127.0.0.1:${port}`, proc, dir }; servers.push(s); return s;
}
after(() => { for (const s of servers) { s.proc.kill(); fs.rmSync(s.dir, { recursive: true, force: true }); } });

let ipn = 0;
/** A tiny browser: own cookie jar + client IP, sends the CSRF headers unless told not to. */
function client(s: Srv, ip = `10.0.0.${++ipn}`) {
  let cookie = '';
  async function call(method: string, p: string, body?: unknown, o: { csrf?: boolean; origin?: string } = {}) {
    const headers: Record<string, string> = { 'x-client-ip': ip };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (o.csrf !== false) { headers['x-fk'] = '1'; headers.origin = o.origin ?? ORIGIN; }
    if (cookie) headers.cookie = cookie;
    const r = await fetch(s.url + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const sc = r.headers.get('set-cookie');
    if (sc) cookie = sc.startsWith('fk_session=;') ? '' : sc.split(';')[0];
    let j: any = null; try { j = await r.json(); } catch { /* empty */ }
    return { status: r.status, body: j, headers: r.headers };
  }
  return { call, get cookie() { return cookie; }, set cookie(c: string) { cookie = c; } };
}
const em = () => `kid${crypto.randomBytes(4).toString('hex')}@example.com`;
let S: Srv;
before(async () => { S = await startServer({ RATE_AUTH_MAX: '1000', RATE_SIGNUP_MAX: '1000' }); });

test('signup, me, logout, login again', async () => {
  const c = client(S), email = em();
  const r = await c.call('POST', '/api/signup', { email: email.toUpperCase(), key: key() });
  assert.equal(r.status, 200); assert.equal(r.body.email, email);
  assert.equal((await c.call('GET', '/api/me')).body.email, email);
  assert.equal((await c.call('POST', '/api/logout', {})).status, 200);
  assert.equal((await c.call('GET', '/api/me')).status, 401);
  assert.equal((await c.call('POST', '/api/login', { email, key: key() })).status, 200);
  assert.equal((await c.call('POST', '/api/signup', { email, key: key() })).status, 409);
  assert.equal((await c.call('POST', '/api/signup', { email: 'nope', key: key() })).status, 400);
  assert.equal((await c.call('POST', '/api/signup', { email: em(), key: 'short' })).status, 400);
});

test('wrong password and unknown email give the same generic error', async () => {
  const c = client(S), email = em();
  await c.call('POST', '/api/signup', { email, key: key() });
  const bad = await client(S).call('POST', '/api/login', { email, key: key('x') });
  const none = await client(S).call('POST', '/api/login', { email: em(), key: key('x') });
  assert.equal(bad.status, 401); assert.equal(none.status, 401);
  assert.deepEqual(bad.body, none.body); assert.equal(bad.body.error, 'Email or password is wrong');
});

test('account locks for 15 minutes after 5 wrong passwords, even for the right one', async () => {
  const email = em(); await client(S).call('POST', '/api/signup', { email, key: key() });
  const c = client(S);
  for (let i = 0; i < 5; i++) assert.equal((await c.call('POST', '/api/login', { email, key: key('wrong') })).status, 401);
  const r = await c.call('POST', '/api/login', { email, key: key() });
  assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) > 800);
});

test('rate limit: 11th auth attempt from one IP in 15 min is 429 with Retry-After; signup 5/hour', async () => {
  const s = await startServer();
  const c = client(s, '10.9.9.9');
  for (let i = 0; i < 10; i++) assert.equal((await c.call('POST', '/api/login', { email: em(), key: key() })).status, 401);
  const r = await c.call('POST', '/api/login', { email: em(), key: key() });
  assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) > 0);
  const d = client(s, '10.9.9.8');
  for (let i = 0; i < 5; i++) assert.equal((await d.call('POST', '/api/signup', { email: em(), key: key() })).status, 200);
  assert.equal((await d.call('POST', '/api/signup', { email: em(), key: key() })).status, 429);
});

test('session cookie: HttpOnly, Secure, SameSite=Strict, Path=/api, rotates on login; API headers', async () => {
  const c = client(S), email = em();
  const r = await c.call('POST', '/api/signup', { email, key: key() });
  const sc = r.headers.get('set-cookie')!;
  for (const f of ['fk_session=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api', 'Max-Age=2592000']) assert.ok(sc.includes(f), f);
  assert.equal(r.headers.get('cache-control'), 'no-store'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  const first = c.cookie;
  await c.call('POST', '/api/login', { email, key: key() });
  assert.notEqual(c.cookie, first);
  const old = client(S); old.cookie = first; assert.equal((await old.call('GET', '/api/me')).status, 401); // old token was revoked
});

test('CSRF: state-changing requests need X-FK and the exact Origin', async () => {
  const c = client(S), email = em();
  assert.equal((await c.call('POST', '/api/signup', { email, key: key() }, { csrf: false })).status, 403);
  assert.equal((await c.call('POST', '/api/signup', { email, key: key() }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await c.call('POST', '/api/signup', { email, key: key() })).status, 200);
  assert.equal((await c.call('PUT', '/api/data', { json: '{}', rev: 0 }, { csrf: false })).status, 403);
  assert.equal((await c.call('POST', '/api/logout', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await c.call('GET', '/api/me', undefined, { csrf: false })).status, 200); // reads don't mutate
});

test('data: revision check, 409 on conflict, size limit', async () => {
  const c = client(S); await c.call('POST', '/api/signup', { email: em(), key: key() });
  assert.deepEqual((await c.call('GET', '/api/data')).body, { json: null, rev: 0 });
  const a = await c.call('PUT', '/api/data', { json: '{"a":1}', rev: 0 }); assert.equal(a.body.rev, 1);
  const stale = await c.call('PUT', '/api/data', { json: '{"a":2}', rev: 0 });
  assert.equal(stale.status, 409); assert.equal(stale.body.rev, 1);
  assert.equal((await c.call('PUT', '/api/data', { json: '{"a":2}', rev: 1 })).body.rev, 2);
  assert.deepEqual((await c.call('GET', '/api/data')).body, { json: '{"a":2}', rev: 2 });
  const big = await c.call('PUT', '/api/data', { json: JSON.stringify({ x: 'y'.repeat(5 * 1024 * 1024) }), rev: 2 });
  assert.equal(big.status, 413);
  assert.equal((await client(S).call('GET', '/api/data')).status, 401);
  const other = client(S); await other.call('POST', '/api/signup', { email: em(), key: key() });
  assert.deepEqual((await other.call('GET', '/api/data')).body, { json: null, rev: 0 }); // accounts are isolated
});

test('password change signs out other sessions; logout-all signs out everything', async () => {
  const email = em(); const a = client(S); await a.call('POST', '/api/signup', { email, key: key() });
  const b = client(S); await b.call('POST', '/api/login', { email, key: key() });
  assert.equal((await a.call('POST', '/api/password', { key: key('no'), newKey: key('new') })).status, 401);
  assert.equal((await a.call('POST', '/api/password', { key: key(), newKey: key('new') })).status, 200);
  assert.equal((await a.call('GET', '/api/me')).status, 200); assert.equal((await b.call('GET', '/api/me')).status, 401);
  assert.equal((await client(S).call('POST', '/api/login', { email, key: key() })).status, 401);
  const c = client(S); assert.equal((await c.call('POST', '/api/login', { email, key: key('new') })).status, 200);
  assert.equal((await c.call('POST', '/api/logout-all', {})).status, 200);
  assert.equal((await a.call('GET', '/api/me')).status, 401);
});

test('sign-up modes: closed and allow-list', async () => {
  const closed = await startServer({ SIGNUP: 'closed', RATE_SIGNUP_MAX: '1000' });
  assert.equal((await client(closed).call('POST', '/api/signup', { email: em(), key: key() })).status, 403);
  const list = await startServer({ ALLOWED_EMAILS: 'mum@example.com', RATE_SIGNUP_MAX: '1000' });
  assert.equal((await client(list).call('POST', '/api/signup', { email: em(), key: key() })).status, 403);
  assert.equal((await client(list).call('POST', '/api/signup', { email: 'Mum@Example.com', key: key() })).status, 200);
});

test('auto sign-out: the session ends after the idle limit (15 min by default; 2 s here)', async () => {
  const short = await startServer({ SESSION_IDLE_MIN: String(2 / 60), RATE_SIGNUP_MAX: '1000' });
  const c = client(short);
  assert.equal((await c.call('POST', '/api/signup', { email: em(), key: key() })).status, 200);
  assert.equal((await c.call('GET', '/api/me')).status, 200);
  await new Promise((r) => setTimeout(r, 2600));
  assert.equal((await c.call('GET', '/api/me')).status, 401);
  assert.equal((await c.call('GET', '/api/data')).status, 401);
});

/* ---------------------------------------------------------------- a simulated authenticator (what Face ID / Touch ID / Hello do) */
const b64u = (b: Buffer) => b.toString('base64url');
const sha256 = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest();
const cb = (major: number, n: number) => (n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]));
const cbBytes = (b: Buffer) => Buffer.concat([cb(2, b.length), b]);
const cbText = (s: string) => Buffer.concat([cb(3, Buffer.byteLength(s)), Buffer.from(s)]);
class Authenticator {
  keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  credId = crypto.randomBytes(32); counter = 0;
  constructor(public userHandle = Buffer.alloc(0)) {}
  cose() {
    const jwk = this.keys.publicKey.export({ format: 'jwk' }) as { x: string; y: string };
    return Buffer.concat([Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21]), cbBytes(Buffer.from(jwk.x, 'base64url')), Buffer.from([0x22]), cbBytes(Buffer.from(jwk.y, 'base64url'))]);
  }
  authData(flags: number, withKey: boolean, rp = 'kids.test') {
    const c = Buffer.alloc(4); c.writeUInt32BE(this.counter);
    const head = Buffer.concat([sha256(rp), Buffer.from([flags]), c]);
    if (!withKey) return head;
    const l = Buffer.alloc(2); l.writeUInt16BE(this.credId.length);
    return Buffer.concat([head, Buffer.alloc(16), l, this.credId, this.cose()]);
  }
  create(opts: any, o: { origin?: string; flags?: number } = {}) {
    const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: opts.challenge, origin: o.origin ?? ORIGIN, crossOrigin: false }));
    const ad = this.authData(o.flags ?? 0x45, true);
    const att = Buffer.concat([Buffer.from([0xa3]), cbText('fmt'), cbText('none'), cbText('attStmt'), Buffer.from([0xa0]), cbText('authData'), cbBytes(ad)]);
    return { id: b64u(this.credId), response: { clientDataJSON: b64u(clientDataJSON), attestationObject: b64u(att), transports: ['internal'] } };
  }
  get(opts: any, o: { counter?: number; flags?: number; handle?: Buffer | null } = {}) {
    this.counter = o.counter ?? this.counter + 1;
    const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: opts.challenge, origin: ORIGIN, crossOrigin: false }));
    const ad = this.authData(o.flags ?? 0x05, false);
    const signature = crypto.sign('sha256', Buffer.concat([ad, sha256(clientDataJSON)]), { key: this.keys.privateKey, dsaEncoding: 'der' });
    const h = o.handle === undefined ? this.userHandle : o.handle;
    return { id: b64u(this.credId), response: { clientDataJSON: b64u(clientDataJSON), authenticatorData: b64u(ad), signature: b64u(signature), userHandle: h ? b64u(h) : undefined } };
  }
}

test('passkey: register while signed in, then sign in with no email (discoverable)', async () => {
  const email = em(), c = client(S); await c.call('POST', '/api/signup', { email, key: key() });
  const opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  assert.equal(opts.rp.id, 'kids.test'); assert.equal(opts.authenticatorSelection.residentKey, 'required'); assert.equal(opts.authenticatorSelection.userVerification, 'required');
  assert.deepEqual(opts.pubKeyCredParams.map((p: any) => p.alg), [-7, -257]);
  const auth = new Authenticator(Buffer.from(opts.user.id, 'base64url'));
  assert.equal((await c.call('POST', '/api/passkey/register/verify', { ...auth.create(opts), name: 'My phone' })).status, 200);
  assert.equal((await c.call('POST', '/api/passkey/register/verify', { ...auth.create(opts), name: 'replay' })).status, 400); // challenge is single use
  const list = (await c.call('GET', '/api/passkeys')).body; assert.equal(list.length, 1); assert.equal(list[0].name, 'My phone');

  const d = client(S); // a fresh browser, signed out
  const lo = (await d.call('POST', '/api/passkey/login/options', {})).body;
  assert.deepEqual(lo.allowCredentials, []); assert.equal(lo.userVerification, 'required');
  const ok = await d.call('POST', '/api/passkey/login/verify', auth.get(lo));
  assert.equal(ok.status, 200); assert.equal(ok.body.email, email);
  assert.equal((await d.call('GET', '/api/me')).body.email, email);
  assert.equal((await d.call('POST', '/api/passkey/login/verify', auth.get(lo))).status, 401); // replayed challenge
  assert.ok((await c.call('GET', '/api/passkeys')).body[0].last_used);

  const del = await c.call('DELETE', `/api/passkeys/${list[0].id}`); assert.equal(del.status, 200);
  const lo2 = (await client(S).call('POST', '/api/passkey/login/options', {})).body;
  assert.equal((await client(S).call('POST', '/api/passkey/login/verify', auth.get(lo2))).status, 401);
});

test('passkey: rejects wrong origin, missing user verification, bad signature, wrong rpId, wrong user handle', async () => {
  const c = client(S); await c.call('POST', '/api/signup', { email: em(), key: key() });
  let opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  const auth = new Authenticator(Buffer.from(opts.user.id, 'base64url'));
  assert.equal((await c.call('POST', '/api/passkey/register/verify', auth.create(opts, { origin: 'https://evil.example' }))).status, 400);
  opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  assert.equal((await c.call('POST', '/api/passkey/register/verify', auth.create(opts, { flags: 0x41 }))).status, 400); // no UV flag
  opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  assert.equal((await c.call('POST', '/api/passkey/register/verify', auth.create(opts))).status, 200);
  const login = async (mut: (a: any) => any) => { const lo = (await client(S).call('POST', '/api/passkey/login/options', {})).body; return client(S).call('POST', '/api/passkey/login/verify', mut(auth.get(lo))); };
  assert.equal((await login((a) => ({ ...a, response: { ...a.response, signature: b64u(crypto.randomBytes(70)) } }))).status, 401);
  const ad = (flags: number) => { const x = Buffer.from(auth.authData(flags, false)); return x; };
  assert.equal((await login((a) => ({ ...a, response: { ...a.response, authenticatorData: b64u(ad(0x01)) } }))).status, 401); // UV missing (and signature no longer matches)
  assert.equal((await login((a) => ({ ...a, response: { ...a.response, authenticatorData: b64u(Buffer.from(auth.authData(0x05, false, 'other.test'))) } }))).status, 401);
  const lo = (await client(S).call('POST', '/api/passkey/login/options', {})).body;
  assert.equal((await client(S).call('POST', '/api/passkey/login/verify', auth.get(lo, { handle: crypto.randomBytes(12) }))).status, 401);
  const lo3 = (await client(S).call('POST', '/api/passkey/login/options', {})).body;
  assert.equal((await client(S).call('POST', '/api/passkey/login/verify', auth.get(lo3, { counter: 5 }))).status, 200); // still works after the failures
});

test('passkey: sign counter must increase (regression rejected)', async () => {
  const c = client(S); await c.call('POST', '/api/signup', { email: em(), key: key() });
  const opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  const auth = new Authenticator(Buffer.from(opts.user.id, 'base64url'));
  await c.call('POST', '/api/passkey/register/verify', auth.create(opts));
  const go = async (counter: number) => { const lo = (await client(S).call('POST', '/api/passkey/login/options', {})).body; return (await client(S).call('POST', '/api/passkey/login/verify', auth.get(lo, { counter }))).status; };
  assert.equal(await go(5), 200); assert.equal(await go(6), 200);
  assert.equal(await go(6), 401); // same counter
  assert.equal(await go(3), 401); // went backwards
  assert.equal(await go(7), 200);
});

test('passkey: RS256 credentials verify too', async () => {
  const c = client(S); await c.call('POST', '/api/signup', { email: em(), key: key() });
  const opts = (await c.call('POST', '/api/passkey/register/options', {})).body;
  const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), jwk = rsa.publicKey.export({ format: 'jwk' }) as { n: string; e: string };
  const credId = crypto.randomBytes(32), cose = Buffer.concat([Buffer.from([0xa4, 0x01, 0x03, 0x03, 0x39, 0x01, 0x00, 0x20]), cbBytes(Buffer.from(jwk.n, 'base64url')), Buffer.from([0x21]), cbBytes(Buffer.from(jwk.e, 'base64url'))]);
  const l = Buffer.alloc(2); l.writeUInt16BE(32);
  const ad = Buffer.concat([sha256('kids.test'), Buffer.from([0x45, 0, 0, 0, 0]), Buffer.alloc(16), l, credId, cose]);
  const att = Buffer.concat([Buffer.from([0xa3]), cbText('fmt'), cbText('none'), cbText('attStmt'), Buffer.from([0xa0]), cbText('authData'), cb(2, ad.length), ad]);
  const cd = Buffer.from(JSON.stringify({ type: 'webauthn.create', challenge: opts.challenge, origin: ORIGIN }));
  assert.equal((await c.call('POST', '/api/passkey/register/verify', { id: b64u(credId), response: { clientDataJSON: b64u(cd), attestationObject: b64u(att) } })).status, 200);
  const lo = (await client(S).call('POST', '/api/passkey/login/options', {})).body;
  const gcd = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: lo.challenge, origin: ORIGIN }));
  const gad = Buffer.concat([sha256('kids.test'), Buffer.from([0x05, 0, 0, 0, 1])]);
  const sig = crypto.sign('sha256', Buffer.concat([gad, sha256(gcd)]), rsa.privateKey);
  const r = await client(S).call('POST', '/api/passkey/login/verify', { id: b64u(credId), response: { clientDataJSON: b64u(gcd), authenticatorData: b64u(gad), signature: b64u(sig) } });
  assert.equal(r.status, 200);
});
