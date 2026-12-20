#!/bin/sh
# FinPlan Kids on a VPS without any registry: runs inside the stock caddy:2-alpine image.
# Downloads the built site from this repo's `site` branch (published by GitHub Actions),
# serves it with Caddy on plain HTTP (:80 — the finplan Caddy in front terminates HTTPS),
# and checks every 5 minutes for a newer build, swapping it in without downtime.
REPO="${KIDS_REPO:-anthonybima/finplan-kids}"
BR="${KIDS_BRANCH:-site}"
TARBALL="https://codeload.github.com/$REPO/tar.gz/refs/heads/$BR"

fetch() {
  rm -rf /srv/kids-new && mkdir -p /srv/kids-new || return 1
  wget -qO- "$TARBALL" | tar xz -C /srv/kids-new --strip-components=1 || return 1
  [ -f /srv/kids-new/www/index.html ] && [ -f /srv/kids-new/Caddyfile ] || return 1
  rm -rf /srv/kids-old
  [ -d /srv/kids ] && mv /srv/kids /srv/kids-old
  mv /srv/kids-new /srv/kids && cp /srv/kids/Caddyfile /etc/caddy/Caddyfile
}
rev() {
  wget -qO- -U finplan-kids-updater --header 'Accept: application/vnd.github.sha' \
    "https://api.github.com/repos/$REPO/commits/$BR" 2>/dev/null
}

until fetch; do echo "finplan-kids: download failed, retrying in 15s"; sleep 15; done
echo "finplan-kids: site ready"

(
  cur=$(rev)
  while true; do
    sleep 300
    new=$(rev)
    if [ -n "$new" ] && [ "$new" != "$cur" ] && fetch; then
      caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile && cur=$new && echo "finplan-kids: updated to $new"
    fi
  done
) &

exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile
