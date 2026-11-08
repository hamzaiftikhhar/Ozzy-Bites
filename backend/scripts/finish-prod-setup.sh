#!/usr/bin/env bash
# Finish production setup: secrets, seed, deploy. Run from backend/:
#   bash scripts/finish-prod-setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> AUTH_SECRET"
openssl rand -base64 48 | npx wrangler secret put AUTH_SECRET --env production

echo "==> ADMIN_IMPORT_TOKEN"
openssl rand -base64 48 | npx wrangler secret put ADMIN_IMPORT_TOKEN --env production

ROOT_ENV="../.env"
if [[ -f "$ROOT_ENV" ]]; then
  PHONE=$(grep -E '^WHATSAPP_PHONE_NUMBER_ID=' "$ROOT_ENV" | head -1 | cut -d= -f2- | tr -d '\r')
  if [[ -n "${PHONE:-}" ]]; then
    echo "==> WHATSAPP_PHONE_NUMBER_ID"
    printf '%s' "$PHONE" | npx wrangler secret put WHATSAPP_PHONE_NUMBER_ID --env production
  else
    echo "WARN: WHATSAPP_PHONE_NUMBER_ID missing in ../.env — set it manually"
  fi
else
  echo "WARN: ../.env not found — put WHATSAPP_PHONE_NUMBER_ID manually"
fi

echo "==> Seed remote D1"
npm run db:seed:prod

echo "==> Deploy"
npx wrangler deploy --env production

echo "==> Verify"
curl -sS "https://ozzy-bites-api.ozzybites.workers.dev/api/health"
echo
curl -sS "https://ozzy-bites-api.ozzybites.workers.dev/api/menu" | head -c 200
echo
echo "Done. Create Meta template named ozzy_login_code (or change WHATSAPP_OTP_TEMPLATE_NAME and redeploy)."
