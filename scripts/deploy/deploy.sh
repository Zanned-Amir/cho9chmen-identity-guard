#!/usr/bin/env bash
#
# Production deploy for cho9chmen.tech: build, reload, seed roles.
# Runs as the `cho9chmen` user in ~/app (called by gh-deploy after `git pull`).
#
#   ./scripts/deploy/deploy.sh
#
# Both apps are built BEFORE anything running is touched: a failed build
# leaves the current site up.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
API="cho9chmen-api"
WEB="cho9chmen-web"
API_PORT=3110

step() { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
die()  { printf '\n\033[1;31mfailed:\033[0m %s\n' "$1" >&2; exit 1; }

cd "$ROOT"

step "Checking configuration"
[[ "$(id -un)" == "cho9chmen" ]] || die "run as the cho9chmen user, not $(id -un) (its PM2 is separate from the other sites)"
[[ -f backend/.env  ]] || die "backend/.env is missing (see scripts/deploy/env/backend.env.prod.example)"
[[ -f frontend/.env ]] || die "frontend/.env is missing (see scripts/deploy/env/frontend.env.prod.example)"
grep -q '^VITE_API_URL=https://api.cho9chmen.tech/api' frontend/.env \
  || die "frontend/.env: VITE_API_URL must be https://api.cho9chmen.tech/api (inlined at build time)"
grep -q '^NODE_ENV=production' backend/.env || die "backend/.env: NODE_ENV must be production"
grep -q "^PORT=$API_PORT" backend/.env || die "backend/.env: PORT must be $API_PORT"
# The eval ablation header must never be honoured on a public API.
if grep -q '^GUARD_EVAL_MODE_ENABLED=true' backend/.env; then
  die "backend/.env: GUARD_EVAL_MODE_ENABLED must be false in production"
fi
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
[[ "$BRANCH" == "main" ]] || die "on branch '$BRANCH', not 'main'"

# npm ci installs exactly the lockfile, so production runs the tree CI tested.
step "Building backend"
( cd backend && npm ci && npm run build ) || die "backend build"

# Both Chrome extension editions are offered on the site (/install): built against the live API, zipped
# into the web app's public folder so they ship with the frontend build below.
step "Building the Chrome extension downloads (personal + enterprise)"
( cd extension && npm ci ) || die "extension install"
mkdir -p frontend/public/downloads
for edition in personal enterprise; do
  ( cd extension && GUARD_API_URL=https://api.cho9chmen.tech/api GUARD_EDITION=$edition GUARD_OUT_DIR=dist-$edition node build.mjs )     || die "extension build ($edition)"
done
python3 - <<'PY' || die "extension zip"
import os, zipfile
for edition, name in (("personal", "cho9chmen-extension"), ("enterprise", "cho9chmen-extension-entreprise")):
    src, out = f"extension/dist-{edition}", f"frontend/public/downloads/{name}.zip"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(src):
            for f in files:
                path = os.path.join(root, f)
                z.write(path, os.path.join(name, os.path.relpath(path, src)))
    print("wrote", out, os.path.getsize(out), "bytes")
PY

step "Building frontend"
( cd frontend && npm ci && npm run build ) || die "frontend build"

step "Reloading PM2"
mkdir -p logs
if pm2 describe "$API" >/dev/null 2>&1 && pm2 describe "$WEB" >/dev/null 2>&1; then
  pm2 reload "$API"
  pm2 reload "$WEB"
else
  echo "first deploy: starting from the ecosystem file"
  pm2 start scripts/deploy/ecosystem.config.cjs
fi
pm2 save

step "Waiting for the API"
for _ in $(seq 1 30); do
  curl -fs -o /dev/null "http://127.0.0.1:$API_PORT/api/health" && break
  sleep 2
done
curl -fs -o /dev/null "http://127.0.0.1:$API_PORT/api/health" || die "API did not answer on :$API_PORT (pm2 logs $API)"

# After the reload: on the first deploy DATABASE_SYNCHRONIZE=true creates the
# tables at boot, and roles can only be written once they exist.
# Demo accounts in users.json are is_test and skipped when NODE_ENV=production.
ROLES_FILE="backend/src/database/seed/data/roles.json"
ORG_ROLES_FILE="backend/src/database/seed/data/organization-roles.json"
DEPLOYED_MARK="logs/.deployed-commit"
LAST="$(cat "$DEPLOYED_MARK" 2>/dev/null || true)"
if [[ -z "$LAST" ]] || ! git cat-file -e "$LAST^{commit}" 2>/dev/null \
  || ! git diff --quiet "$LAST" HEAD -- "$ROLES_FILE" "$ORG_ROLES_FILE"; then
  step "Seeding roles (first deploy or roles changed)"
  ( cd backend && npm run seed:roles && npm run seed:organization-roles ) || die "role seeding"
else
  step "Roles unchanged"
fi

git rev-parse HEAD > "$DEPLOYED_MARK"
HISTORY="logs/.deploy-history"
[[ "$(tail -n 1 "$HISTORY" 2>/dev/null || true)" == "$(git rev-parse HEAD)" ]] || git rev-parse HEAD >> "$HISTORY"
tail -n 20 "$HISTORY" > "$HISTORY.tmp" && mv "$HISTORY.tmp" "$HISTORY"

step "Done: $(git rev-parse --short HEAD)"
pm2 list
