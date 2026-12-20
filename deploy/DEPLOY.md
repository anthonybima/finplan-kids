# Deploy FinPlan Kids

Runs on the same VPS as FinPlan (`finplan` project, Docker network `finplan_default`). Static site (Caddy container) plus a small API container (accounts, passkeys, data).

1. **Create the repo** `anthonybima/finplan-kids` on GitHub (empty, no README).
2. **Push** this project to `main`: `git push -u origin main`. The Actions workflow builds `dist-web/` and force-pushes it to the `site` branch.
3. **Enable write permission**: repo Settings → Actions → General → Workflow permissions → *Read and write*. Then re-run the workflow (or push again) so the `site` branch exists.
4. **DNS**: add an A record `finplankids.bimabearing.cloud` → the VPS IP.
5. **Start the container**: in hPanel → Docker Manager, add project `finplan-kids` from `deploy/docker-compose.vps.yml` (raw file from this repo). It starts two containers, `finplan-kids` (site) and `finplan-kids-api` (Node 22, data in the `finplan_kids_data` volume), publishes no ports and joins `finplan_default`.
6. **Route the domain**: in the `finplan` Caddyfile on the VPS, add:

   ```
   finplankids.bimabearing.cloud {
     reverse_proxy finplan-kids:80
   }
   ```

   Reload the finplan Caddy so it obtains the HTTPS certificate for `finplankids.bimabearing.cloud`.
7. **Verify**: open https://finplankids.bimabearing.cloud. New builds appear within about 5 minutes of a push to `main`.

## Accounts & security

- **Sign-up**: `SIGNUP=open` (default in the compose file). Switch to `first` (only the first account) or `closed`, or set `ALLOWED_EMAILS` (comma list) in the `finplan-kids-api` environment, then restart that container. Once the family has signed up, set `SIGNUP=closed`.
- **Forgot password**: there is no email. The owner can delete the account row (or restore from `/data/backups`) and the person signs up again; data of a deleted account is gone.
- **Backups**: the server copies its database to `/data/backups/kids-YYYY-MM-DD.db` daily and keeps 14.
- **Face ID / fingerprint** (passkeys) only work on the real HTTPS address (`PUBLIC_URL`). The RP ID is its hostname: changing the domain makes existing passkeys unusable (passwords still work).
- **Client IP** for rate limits: the kids Caddy trusts the private network and passes `X-Client-IP`; the API only listens on the internal Docker network.
- After a push to `main`, the Action publishes the site, `server.mjs` and `api-run.mjs` to the `site` branch; the API container restarts on the new code within about 5 minutes.
- **Local dev**: `PUBLIC_URL=http://localhost:5173 DATA_DIR=./.data node server/server.mjs` then `npm run dev` (Vite proxies `/api`).
