#!/usr/bin/env bash
# Deploy on EC2 with Node only (NO Docker).
# Run on the Ubuntu EC2 instance from the project root.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

PUBLIC_IP="$(curl -s --max-time 3 http://169.254.169.254/latest/meta-data/public-ipv4 || true)"
if [[ -z "${PUBLIC_IP}" ]]; then
  PUBLIC_IP="$(curl -s --max-time 3 ifconfig.me || hostname -I | awk '{print $1}')"
fi

echo "==> Public IP: ${PUBLIC_IP}"

# Node 22 via NodeSource or nvm
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 22 ]]; then
  echo "==> Installing Node.js 22"
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

node -v
npm -v

bash ec2/scripts/prepare-api-menu.sh
mkdir -p ec2/data logs

echo "==> Installing dependencies"
npm --prefix ec2/api install --omit=dev
npm install
# Same-origin /api (Next rewrite) so admin/customer cookies work in the browser.
NEXT_PUBLIC_API_BASE_URL= API_PROXY_TARGET=http://127.0.0.1:8787 npm run build

echo "==> Writing systemd services"
sudo tee /etc/systemd/system/ozzy-api.service >/dev/null <<EOF
[Unit]
Description=Ozzy Bites API (Express + SQLite)
After=network.target

[Service]
Type=simple
WorkingDirectory=${ROOT}/ec2/api
Environment=PORT=8787
Environment=DATA_DIR=${ROOT}/ec2/data
Environment=MENU_PATH=${ROOT}/ec2/api/menu.json
Environment=DEV_FIXED_OTP=123456
Environment=ADMIN_EMAIL=1081abdullahshahbaz@gmail.com
Environment=ADMIN_PASSWORD=Slimshaddy@1001
Environment=FRONTEND_ORIGIN=http://${PUBLIC_IP}:3000,http://127.0.0.1:3000
Environment=NODE_OPTIONS=--experimental-sqlite
ExecStart=$(command -v node) --experimental-sqlite ${ROOT}/ec2/api/server.mjs
Restart=always
RestartSec=3
User=$(whoami)

[Install]
WantedBy=multi-user.target
EOF

sudo tee /etc/systemd/system/ozzy-web.service >/dev/null <<EOF
[Unit]
Description=Ozzy Bites Frontend (Next.js)
After=network.target ozzy-api.service

[Service]
Type=simple
WorkingDirectory=${ROOT}
Environment=PORT=3000
Environment=NODE_ENV=production
Environment=NEXT_PUBLIC_API_BASE_URL=
Environment=API_PROXY_TARGET=http://127.0.0.1:8787
ExecStart=$(command -v npm) run start
Restart=always
RestartSec=3
User=$(whoami)

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable ozzy-api ozzy-web
sudo systemctl restart ozzy-api ozzy-web

sleep 2
sudo systemctl --no-pager --full status ozzy-api ozzy-web || true

echo ""
echo "============================================"
echo " Ozzy Bites is running (Node only, no Docker)"
echo " Website:  http://${PUBLIC_IP}:3000"
echo " Admin:    http://${PUBLIC_IP}:3000/admin  (email + password)"
echo " API:      http://${PUBLIC_IP}:8787/api/health"
echo " OTP:      123456"
echo "============================================"
echo "Open EC2 security group ports: 22, 3000, 8787"
echo "Share with Sir: http://${PUBLIC_IP}:3000"
