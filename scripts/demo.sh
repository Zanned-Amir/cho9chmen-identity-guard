#!/usr/bin/env bash
#
# Demo for the video: fictional pages on their fake domains + a separate Chrome window.
#
#   ./scripts/demo.sh            start the demo pages and open the demo Chrome window
#   ./scripts/demo.sh --pages    only start the demo pages (open Chrome yourself)
#
# Needs the API running (./scripts/dev.sh). The demo window has its own profile
# (.demo-profile/, git-ignored) where every domain resolves to the local demo server,
# so real sites don't load there: use your normal Chrome for everything else.
# Ctrl+C stops the demo pages.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PORT="${DEMO_PORT:-8099}"
PROFILE="$ROOT/.demo-profile"
EXT="$ROOT/extension/dist"

if [[ ! -f "$EXT/manifest.json" ]]; then
  echo "extension/dist is missing: run  cd extension && npm install && npm run build" >&2
  exit 1
fi

node "$ROOT/eval/demo/serve.mjs" &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 1

[[ "${1:-}" == "--pages" ]] && { echo "Demo pages running on 127.0.0.1:$PORT (Ctrl+C to stop)"; wait $SERVER; }

find_chrome() {
  local candidates=(
    "/c/Program Files/Google/Chrome/Application/chrome.exe"
    "/c/Program Files (x86)/Google/Chrome/Application/chrome.exe"
    "$LOCALAPPDATA/Google/Chrome/Application/chrome.exe"
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    "$(command -v google-chrome 2>/dev/null || true)"
    "$(command -v chromium 2>/dev/null || true)"
  )
  for c in "${candidates[@]}"; do [[ -n "$c" && -x "$c" ]] && { echo "$c"; return; }; done
}
CHROME="${CHROME:-$(find_chrome)}"
if [[ -z "$CHROME" ]]; then
  echo "Chrome not found: set CHROME=/path/to/chrome and run again." >&2
  wait $SERVER
fi

# Chrome wants Windows paths on Windows (Git Bash).
winpath() { command -v cygpath >/dev/null && cygpath -w "$1" || echo "$1"; }

FIRST_RUN=0
[[ -d "$PROFILE" ]] || FIRST_RUN=1
mkdir -p "$PROFILE"

START_URLS=("http://sms.example/")
if [[ $FIRST_RUN -eq 1 ]]; then
  # Recent Chrome ignores --load-extension, so the extension is loaded once by hand in this profile.
  START_URLS=("chrome://extensions/" "${START_URLS[@]}")
  cat <<MSG

First run of the demo window:
  1. In the chrome://extensions tab, turn on "Developer mode" (top right).
  2. Click "Load unpacked" and choose:  $(winpath "$EXT")
  3. Click the Cho9chmen icon → set the language to Darja (Tounsi).
The demo profile remembers this for next time.

MSG
fi

"$CHROME" \
  --user-data-dir="$(winpath "$PROFILE")" \
  --host-resolver-rules="MAP * 127.0.0.1:$PORT, EXCLUDE localhost" \
  --no-first-run --no-default-browser-check \
  --window-size=1440,900 \
  "${START_URLS[@]}" >/dev/null 2>&1 &

echo "Demo window open. Pages: sms.example · betbank-verification.xyz · secure-auth-gateway.net · chat.example · betbank.example · forum-dev-tunisie.com"
echo "Ctrl+C stops the demo pages."
wait $SERVER
