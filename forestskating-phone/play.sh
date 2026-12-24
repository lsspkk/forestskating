#!/usr/bin/env bash
# Starts Forestskating in your browser. Works on Ubuntu and on Ubuntu under WSL.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
PORT="${PORT:-8766}"            # keep the same port: saves and scores belong to this address
URL="http://localhost:$PORT/"

open_browser() {
  if grep -qi microsoft /proc/version 2>/dev/null && [ -x /mnt/c/Windows/explorer.exe ]; then
    /mnt/c/Windows/explorer.exe "$URL" || true   # explorer.exe always returns 1
  elif command -v xdg-open >/dev/null; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
}
serving_game() { python3 -c "import sys,urllib.request as u; sys.exit(b'Forestskating' not in u.urlopen('$URL',timeout=2).read())" 2>/dev/null; }

if serving_game; then echo "Already running: $URL"; [ -n "${NO_OPEN:-}" ] || open_browser; exit 0; fi
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 30); do serving_game && break; sleep 0.1; done
if ! serving_game; then echo "Port $PORT is taken by another program. Try: PORT=8790 ./play.sh" >&2; exit 1; fi
echo "Forestskating is running at $URL"
echo "Press Ctrl+C here to stop it."
[ -n "${NO_OPEN:-}" ] || open_browser
wait $SERVER
