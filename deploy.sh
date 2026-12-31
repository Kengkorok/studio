#!/usr/bin/env bash
# Auto-deploy Studio di server: tarik main terkini, bina semula container, tunggu health.
#
# Guna:
#   ./deploy.sh                 # deploy penuh (pull + build + health check)
#   SKIP_BUILD=1 ./deploy.sh    # pull sahaja, tak sentuh Docker
#
# Dijalankan automatik oleh systemd user timer `studio-deploy.timer` setiap 2 minit.
set -euo pipefail

cd "$(dirname "$(readlink -f "$0")")"

BRANCH=${BRANCH:-main}
HEALTH_URL=${HEALTH_URL:-http://127.0.0.1:8460/healthz}

log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }

git fetch --quiet origin "$BRANCH"
remote=$(git rev-parse "origin/$BRANCH")
local=$(git rev-parse HEAD)

if [ "$local" = "$remote" ]; then
  log "Tiada perubahan — masih di $local"
  exit 0
fi

# Jangan pernah buang kerja yang belum commit: langkau deploy dan bagi amaran.
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  log "RALAT: ada fail belum commit di $(pwd) — deploy dilangkau."
  exit 1
fi

current_branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$current_branch" != "$BRANCH" ]; then
  log "Tukar branch $current_branch → $BRANCH"
  git checkout --quiet "$BRANCH"
fi

if ! git merge --ff-only --quiet "origin/$BRANCH"; then
  log "RALAT: $BRANCH setempat ada commit yang tak ada di origin/$BRANCH. Kemas dulu, deploy tak dijalankan."
  exit 1
fi

log "Deploy $remote"

if [ "${SKIP_BUILD:-0}" = "1" ]; then
  log "SKIP_BUILD=1 — berhenti selepas pull"
  exit 0
fi

if ! docker compose up -d --build studio; then
  log "RALAT: docker compose gagal dibina — container lama masih berjalan."
  exit 1
fi

for _ in $(seq 1 40); do
  if curl -fsS --max-time 3 "$HEALTH_URL" >/dev/null; then
    log "OK: $HEALTH_URL sihat — $remote sudah live"
    exit 0
  fi
  sleep 3
done

log "RALAT: health check gagal selepas 120s — semak: docker compose logs --tail=80 studio"
exit 1
