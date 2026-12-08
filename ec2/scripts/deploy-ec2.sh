#!/usr/bin/env bash
# Run THIS SCRIPT ON THE EC2 INSTANCE after you have cloned/copied the project.
# Do not paste AWS passwords into chat. Log into AWS Console yourself.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

echo "==> Preparing menu seed for API image"
bash ec2/scripts/prepare-api-menu.sh

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Install with:"
  echo "  curl -fsSL https://get.docker.com | sudo sh"
  echo "  sudo usermod -aG docker \$USER   # then log out/in"
  exit 1
fi

echo "==> Building and starting Ozzy Bites (nginx :80 + web + api)"
cd ec2
docker compose up -d --build

PUBLIC_IP="$(curl -s --max-time 3 http://169.254.169.254/latest/meta-data/public-ipv4 || true)"
if [[ -z "$PUBLIC_IP" ]]; then
  PUBLIC_IP="$(curl -s --max-time 3 ifconfig.me || hostname -I | awk '{print $1}')"
fi

echo ""
echo "============================================"
echo " Ozzy Bites is starting on this machine"
echo " Open in browser:  http://${PUBLIC_IP}/"
echo " Health check:     http://${PUBLIC_IP}/api/health"
echo " Login OTP (demo): 123456"
echo "============================================"
echo "Share this IP with your teacher: ${PUBLIC_IP}"
echo ""
docker compose ps
