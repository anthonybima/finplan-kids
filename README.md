# FinPlan Kids 🐧

A kid-friendly money app from FinPlan: budget jars + goals, statement scan (CSV/Excel/PDF/paste, photo via Claude), and Pip the penguin advisor (cash / bonds / stocks from the macro "money weather"). No market charts.

```bash
npm install
npm run dev        # http://localhost:5173
npm test
npm run build:web  # dist-web/ for hosting
```

Spec: docs/SPEC.md · Deploy: deploy/DEPLOY.md · Site: https://finplankids.bimabearing.cloud

## Accounts and security defaults

On the website you sign in first (email + password, optional Face ID / fingerprint). Inside Claude artifacts there is no server and no login (data stays on the device).

- **Password never leaves the device**: the browser derives a login key (PBKDF2-SHA256, 600k rounds, salt `finplan-kids:<email>`); the server hashes that again with scrypt (N=2^15) and a per-user salt, compares in constant time, and does the same work for unknown emails (generic "Email or password is wrong").
- **Password rules** (browser): 10+ characters, not containing your email name, not in a list of ~200 common passwords; strength meter.
- **Abuse limits**: 10 sign-in attempts / 15 min per IP and per email; 15-minute lock after 5 wrong passwords; 5 sign-ups / hour / IP; `429` with `Retry-After`.
- **Sessions**: random 32-byte token (only its SHA-256 is stored) in an `HttpOnly; Secure; SameSite=Strict; Path=/api` cookie; 30 days absolute; **auto sign-out after 15 min without activity** (server-enforced, `SESSION_IDLE_MIN`, also when the tab is closed); rotated on every sign-in; sign out / sign out everywhere; changing the password signs out other devices.
- **CSRF**: every state-changing request needs `X-FK: 1` and `Origin` equal to `PUBLIC_URL`.
- **Passkeys (WebAuthn)**: discoverable credentials, user verification required (biometric or device PIN), attestation none, ES256/RS256, single-use 5-minute challenges, origin + RP ID + signature + signature-counter checks. Remove them any time in Me → Security.
- **App lock & auto sign-out**: locks after 5 min in the background (unlock with biometric or password); a "Still there?" warning at 14 min, then sign-out at 15 min idle, clearing this device's copy of the data (unsynced edits are saved first).
- **Data**: one JSON copy per account on the server (max 5 MB, revision-checked; a conflict reloads the server copy). The Claude API key is never sent to the server. Audit log and daily backups (14 kept) are on the server; no secrets are logged.
- Server: `server/server.mjs` (Node 22, no npm dependencies). Env: `PUBLIC_URL`, `SIGNUP=open|closed|first`, `ALLOWED_EMAILS`, `DATA_DIR`. See deploy/DEPLOY.md.
