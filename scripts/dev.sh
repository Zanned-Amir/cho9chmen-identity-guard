#!/usr/bin/env bash
#
# Local development: Docker services + API + web app, in one terminal.
#
#   ./scripts/dev.sh             (re)start everything; a previous run of this project is closed first
#   ./scripts/dev.sh --setup     first run: create .env files, npm install, then start
#   ./scripts/dev.sh --no-infra  don't touch Docker (services already running elsewhere)
#   ./scripts/dev.sh --stop      close this project's API and web app, keep Docker
#   ./scripts/dev.sh --down      close the API and web app, then stop Docker
#
# Only processes started from this repository are ever closed; anything else
# holding port 3000/4000 is reported, never killed. Ctrl+C stops API and web.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE=(docker compose -p tunihack -f backend/docker-compose.dev.yml)
DB_CONTAINER="tunihack-database-1"
API_PORT=3000
WEB_PORT=4000

SETUP=0
INFRA=1
STOP=0
DOWN=0
for arg in "$@"; do
  case "$arg" in
    --setup) SETUP=1 ;;
    --no-infra) INFRA=0 ;;
    --stop) STOP=1 ;;
    --down) DOWN=1 ;;
    -h|--help) sed -n '3,12p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) printf 'unknown option: %s\n' "$arg" >&2; exit 1 ;;
  esac
done

step() { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
warn() { printf '\033[1;33mwarning:\033[0m %s\n' "$1"; }
die()  { printf '\n\033[1;31mfailed:\033[0m %s\n' "$1" >&2; exit 1; }

port_in_use() { (echo >"/dev/tcp/127.0.0.1/$1") >/dev/null 2>&1; }

IS_WINDOWS=0
command -v taskkill >/dev/null 2>&1 && command -v cygpath >/dev/null 2>&1 && IS_WINDOWS=1
ROOT_WIN="$ROOT"
[[ "$IS_WINDOWS" == "1" ]] && ROOT_WIN="$(cygpath -w "$ROOT")"

# PID listening on a TCP port (empty if none).
port_owner() {
  if [[ "$IS_WINDOWS" == "1" ]]; then
    netstat -ano | awk -v p=":$1" '$1 == "TCP" && $4 == "LISTENING" && substr($2, length($2) - length(p) + 1) == p { print $5; exit }'
  else
    lsof -ti "tcp:$1" -sTCP:LISTEN 2>/dev/null | head -1
  fi
}

proc_cmdline() {
  if [[ "$IS_WINDOWS" == "1" ]]; then
    powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=$1').CommandLine" 2>/dev/null | tr -d '\r'
  else
    ps -o args= -p "$1" 2>/dev/null
  fi
}

proc_parent() {
  if [[ "$IS_WINDOWS" == "1" ]]; then
    powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=$1').ParentProcessId" 2>/dev/null | tr -d '\r '
  else
    ps -o ppid= -p "$1" 2>/dev/null | tr -d ' '
  fi
}

# True only when the process was started from this repository.
is_ours() {
  local cmd
  cmd="$(proc_cmdline "$1")"
  [[ -n "$cmd" ]] || return 1
  shopt -s nocasematch
  local result=1
  [[ "$cmd" == *"$ROOT_WIN"* || "$cmd" == *"$ROOT"* ]] && result=0
  shopt -u nocasematch
  return "$result"
}

kill_tree() {
  if [[ "$IS_WINDOWS" == "1" ]]; then
    taskkill //T //F //PID "$1" >/dev/null 2>&1 || true
  else
    pkill -TERM -P "$1" 2>/dev/null || true
    kill -TERM "$1" 2>/dev/null || true
  fi
}

# Closes a previous run of this project on a port. The topmost ancestor that
# still belongs to the repo is killed, so watchers (nest --watch, react-router
# dev) go too and can't respawn the server.
stop_port() {
  local port="$1" name="$2" pid top parent
  pid="$(port_owner "$port")"
  [[ -n "$pid" && "$pid" != "0" ]] || return 0
  if ! is_ours "$pid"; then
    die "port $port is used by another program (pid $pid): $(proc_cmdline "$pid") — close it yourself"
  fi
  top="$pid"
  while parent="$(proc_parent "$top")" && [[ -n "$parent" && "$parent" != "0" ]] && is_ours "$parent"; do
    top="$parent"
  done
  kill_tree "$top"
  echo "closed previous $name (pid $top)"
}

# Dev watchers of this repo that hold no port (left behind when only the
# server process was killed). Matched by command line inside this repo only.
leftover_watchers() {
  if [[ "$IS_WINDOWS" == "1" ]]; then
    powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { \$_.CommandLine -like '*$ROOT_WIN*' -and (\$_.CommandLine -like '*nest.js*build*--watch*' -or \$_.CommandLine -like '*react-router*dev*bin.cjs*dev*' -or \$_.CommandLine -like '*backend*dist*main.js*') } | ForEach-Object { \$_.ProcessId }" 2>/dev/null | tr -d '\r'
  else
    pgrep -f "$ROOT/backend/node_modules/.*nest.* build .*--watch|$ROOT/frontend/node_modules/.*react-router.*dev|$ROOT/backend/dist/main.js" 2>/dev/null || true
  fi
}

stop_project() {
  stop_port "$API_PORT" "API"
  stop_port "$WEB_PORT" "web app"
  local pid count=0
  for pid in $(leftover_watchers); do
    kill_tree "$pid"
    count=$((count + 1))
  done
  [[ "$count" -gt 0 ]] && echo "closed $count leftover dev watcher(s)"
  for _ in $(seq 1 20); do
    port_in_use "$API_PORT" || port_in_use "$WEB_PORT" || return 0
    sleep 0.5
  done
  die "ports $API_PORT/$WEB_PORT are still busy after closing the previous run"
}

cd "$ROOT"

if [[ "$STOP" == "1" || "$DOWN" == "1" ]]; then
  step "Closing this project's API and web app"
  stop_project
  if [[ "$DOWN" == "1" ]]; then
    step "Stopping Postgres, Redis, Mailpit, MinIO"
    "${COMPOSE[@]}" down
  fi
  exit 0
fi

# ── Preflight ────────────────────────────────────────────────────────
step "Checking tools"
for tool in node npm curl; do
  command -v "$tool" >/dev/null || die "$tool is not installed"
done
if [[ "$INFRA" == "1" ]]; then
  command -v docker >/dev/null || die "docker is not installed (or use --no-infra)"
  docker info >/dev/null 2>&1 || die "Docker is not running — start Docker Desktop first"
fi

if [[ "$SETUP" == "1" ]]; then
  step "Creating env files"
  # Never overwrite: an existing .env may hold a real API key.
  [[ -f backend/.env ]] && echo "backend/.env kept" || { cp backend/.env.dev backend/.env; echo "backend/.env created"; }
  [[ -f frontend/.env ]] && echo "frontend/.env kept" || { cp frontend/.env.example frontend/.env; echo "frontend/.env created"; }
fi

[[ -f backend/.env  ]] || die "backend/.env is missing — run ./scripts/dev.sh --setup"
[[ -f frontend/.env ]] || die "frontend/.env is missing — run ./scripts/dev.sh --setup"

grep -q "^FRONTEND_URL=http://localhost:$WEB_PORT" backend/.env \
  || warn "backend/.env FRONTEND_URL is not http://localhost:$WEB_PORT — the browser will hit CORS errors"
grep -q '^ANTHROPIC_API_KEY=.\+' backend/.env \
  || warn "ANTHROPIC_API_KEY is empty in backend/.env — the guard runs on rules only"

if port_in_use "$API_PORT" || port_in_use "$WEB_PORT"; then
  step "A previous run is still up — closing it"
  stop_project
fi

# ── Dependencies ─────────────────────────────────────────────────────
for app in backend frontend; do
  if [[ "$SETUP" == "1" || ! -d "$app/node_modules" ]]; then
    step "Installing $app dependencies"
    ( cd "$app" && npm install --no-audit --no-fund ) || die "npm install in $app"
  fi
done

# ── Docker services ──────────────────────────────────────────────────
if [[ "$INFRA" == "1" ]]; then
  step "Starting Postgres, Redis, Mailpit, MinIO"
  "${COMPOSE[@]}" up -d || die "docker compose up"

  printf 'waiting for Postgres'
  for _ in $(seq 1 60); do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$DB_CONTAINER" 2>/dev/null || echo starting)"
    [[ "$status" == "healthy" ]] && break
    printf '.'; sleep 1
  done
  echo
  [[ "${status:-}" == "healthy" ]] || die "Postgres did not become healthy (docker logs $DB_CONTAINER)"
fi

# ── Run ──────────────────────────────────────────────────────────────
PIDS=()

stop_all() {
  trap - INT TERM EXIT
  printf '\n\033[1;34m==>\033[0m Stopping API and web app\n'
  for pid in "${PIDS[@]}"; do
    # On Windows (Git Bash) killing npm leaves its node child running and
    # holding the port; taskkill /T takes the whole process tree.
    if [[ -r "/proc/$pid/winpid" ]] && command -v taskkill >/dev/null; then
      taskkill //T //F //PID "$(cat "/proc/$pid/winpid")" >/dev/null 2>&1 || true
    else
      pkill -TERM -P "$pid" 2>/dev/null || true
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
}
trap stop_all INT TERM EXIT

# Each app's output is prefixed and coloured so both fit in one terminal.
run_app() {
  local name="$1" color="$2" dir="$3"; shift 3
  ( cd "$dir" && "$@" 2>&1 | sed -u "s/^/$(printf '\033[%sm[%s]\033[0m ' "$color" "$name")/" ) &
  PIDS+=("$!")
}

step "Starting API (:$API_PORT) and web app (:$WEB_PORT)"
run_app api "1;34" backend npm run start:dev
run_app web "1;35" frontend npm run dev

printf 'waiting for the API'
for _ in $(seq 1 120); do
  curl -sf "http://localhost:$API_PORT/api/security/shield/brands" >/dev/null && break
  printf '.'; sleep 1
done
echo

# First run: the API creates the tables, then the roles and demo users are seeded.
if [[ "$INFRA" == "1" ]]; then
  DB_USER="$(grep '^DATABASE_USER=' backend/.env | cut -d= -f2-)"
  DB_NAME="$(grep '^DATABASE_NAME=' backend/.env | cut -d= -f2-)"
  ROLES="$(docker exec "$DB_CONTAINER" psql -U "${DB_USER:-admin}" -d "${DB_NAME:-backend_db}" -tAc 'SELECT count(*) FROM roles' 2>/dev/null || echo error)"
  if [[ "$ROLES" == "0" ]]; then
    step "Empty database — seeding roles and demo accounts"
    ( cd backend && npm run seed && npm run seed:organization-roles ) || warn "seeding failed; run it manually: cd backend && npm run seed && npm run seed:organization-roles"
  fi
fi

cat <<EOF

$(printf '\033[1;32m')Cho9chmen Identity Guard is running$(printf '\033[0m')
  API         http://localhost:$API_PORT/api      (Swagger: /api/docs)
  Backoffice  http://localhost:$WEB_PORT/backoffice   super@example.com / Super@123456 (2FA code in Mailpit)
  Enterprise  http://localhost:$WEB_PORT/org          user@example.com / User@123456
  Mailpit     http://localhost:8025
  MinIO       http://localhost:9001

Ctrl+C to stop. Running ./scripts/dev.sh again restarts cleanly; --down also stops Docker.
EOF

wait
