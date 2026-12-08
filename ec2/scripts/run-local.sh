#!/usr/bin/env bash
# Start simple stack locally (NO Docker): API :8787 + Next :3000
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
# shellcheck disable=SC1091
[[ -s "$NVM_DIR/nvm.sh" ]] && . "$NVM_DIR/nvm.sh"
command -v nvm >/dev/null 2>&1 && nvm use 22 >/dev/null || true

if ! command -v node >/dev/null; then
  echo "Node.js required (use Node 22+)."
  exit 1
fi

bash ec2/scripts/prepare-api-menu.sh
mkdir -p ec2/data

if [[ ! -d ec2/api/node_modules ]]; then
  echo "==> npm install (API)"
  npm --prefix ec2/api install
fi
if [[ ! -d node_modules ]]; then
  echo "==> npm install (frontend)"
  npm install
fi

API_PID=""
WEB_PID=""
cleanup() {
  [[ -n "$API_PID" ]] && kill "$API_PID" 2>/dev/null || true
  [[ -n "$WEB_PID" ]] && kill "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "==> Starting API on http://127.0.0.1:8787"
(
  cd ec2/api
  DATA_DIR="$ROOT/ec2/data" \
  MENU_PATH="$ROOT/ec2/api/menu.json" \
  PORT=8787 \
  FRONTEND_ORIGIN="http://localhost:3000,http://127.0.0.1:3000" \
  DEV_FIXED_OTP=123456 \
  node --experimental-sqlite server.mjs
) &
API_PID=$!

# Wait for health
for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:8787/api/health >/dev/null; then
    break
  fi
  sleep 0.5
done
curl -sf http://127.0.0.1:8787/api/health >/dev/null || { echo "API failed to start"; exit 1; }

echo "==> Starting frontend on http://127.0.0.1:3000"
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8787 npm run dev &
WEB_PID=$!

echo ""
echo "============================================"
echo " Local Ozzy Bites (no Docker)"
echo " Website:  http://127.0.0.1:3000"
echo " API:      http://127.0.0.1:8787/api/health"
echo " OTP:      123456"
echo " Ctrl+C to stop"
echo "============================================"

wait
