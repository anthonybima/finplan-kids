# Deploy FinPlan Kids

Runs on the same VPS as FinPlan (`finplan` project, Docker network `finplan_default`). Static site only, no API.

1. **Create the repo** `anthonybima/finplan-kids` on GitHub (empty, no README).
2. **Push** this project to `main`: `git push -u origin main`. The Actions workflow builds `dist-web/` and force-pushes it to the `site` branch.
3. **Enable write permission**: repo Settings → Actions → General → Workflow permissions → *Read and write*. Then re-run the workflow (or push again) so the `site` branch exists.
4. **DNS**: add an A record `finplankids.bimabearing.cloud` → the VPS IP.
5. **Start the container**: in hPanel → Docker Manager, add project `finplan-kids` from `deploy/docker-compose.vps.yml` (raw file from this repo). It publishes no ports and joins `finplan_default`.
6. **Route the domain**: in the `finplan` Caddyfile on the VPS, add:

   ```
   finplankids.bimabearing.cloud {
     reverse_proxy finplan-kids:80
   }
   ```

   Reload the finplan Caddy so it obtains the HTTPS certificate for `finplankids.bimabearing.cloud`.
7. **Verify**: open https://finplankids.bimabearing.cloud. New builds appear within about 5 minutes of a push to `main`.
