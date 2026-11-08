# Ozzy Bites ordering API — setup guide

This guide covers (1) running everything locally with mock providers, and (2) the
account/secret steps you do later to go live. Nothing here has been deployed.

---

## 1. Local development (no external accounts needed)

Requirements: **Node 20+** (`nvm use 22` — repo has `.nvmrc`).

```bash
# one time
cd backend
npm install
cp .dev.vars.example .dev.vars        # local secrets (git-ignored)
npm run setup:local                   # creates local D1, applies migrations, loads the menu

# every time — terminal 1 (API on http://localhost:8787)
cd backend && npm run dev

# terminal 2 (website on http://localhost:3000)
npm install && npm run dev
```

The site uses `NEXT_PUBLIC_API_BASE_URL` (defaults to `http://localhost:8787` in dev).

Local behaviour:

| Feature | Local (mock) behaviour |
|---|---|
| WhatsApp OTP | `WHATSAPP_PROVIDER=mock`: the code is printed in the API terminal (`[mock-whatsapp] OTP for …`) **and** shown on the login form under "Development mode — your code is …". |
| POS | `POS_ENABLED=false`: orders are saved with POS status `awaiting_pos_configuration`. Set `POS_ENABLED=true` + `POS_MODE=mock` in `.dev.vars` to exercise the queue → mock POS path. |
| Cron (outbox recovery / cleanup) | Not automatic locally. Trigger with `curl "http://localhost:8787/cdn-cgi/handler/scheduled"`. |

Useful commands (in `backend/`):

```bash
npm test                      # 122 API tests in the real Workers runtime (workerd)
npm run typecheck
npm run db:reset:local        # wipe local D1 and re-seed
npm run seed:build            # regenerate seed/ from ../src/data/menuData.ts + ../src/config/ordering.ts
npm run check:prod-config     # static check of production settings before deploying
```

Browser tests (repo root): `npm run test:e2e` — starts an isolated API on :8788 with a
fresh database and the site on :3100, then runs the whole customer journey on desktop
and mobile viewports.

### macOS 12 note (this machine)

Current Cloudflare tooling requires macOS 13.5+. The repo pins **wrangler 4.59.2 /
workerd 1.20260114** — the newest runtime build that still runs on macOS 12 — and
`scripts/wrangler.mjs` bypasses wrangler's OS-version gate **only** on macOS < 13.5.
On macOS 13.5+/Linux you can upgrade freely:
`npm i -D wrangler@latest @cloudflare/vitest-pool-workers@latest vitest@<matching>`.

### Admin API (staff/ops, not for customers)

All `/api/admin/*` routes need `Authorization: Bearer $ADMIN_IMPORT_TOKEN`.

```bash
T=dev-admin-token-change-me-0123456789abcdef   # local value from .dev.vars
A=http://localhost:8787

curl -s $A/api/admin/config-check -H "Authorization: Bearer $T"
curl -s $A/api/admin/settings      -H "Authorization: Bearer $T"

# Close/open the store, change fees, enable pickup, set opening hours (Asia/Karachi):
curl -s -X PUT $A/api/admin/settings -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
  -d '{"store_open": true, "pickup_enabled": false,
       "opening_hours": {"mon":[["10:00","02:00"]],"tue":[["10:00","02:00"]],"wed":[["10:00","02:00"]],
                         "thu":[["10:00","02:00"]],"fri":[["10:00","02:00"]],"sat":[["10:00","02:00"]],"sun":[["10:00","02:00"]]}}'

# Re-import the whole menu (items missing from the file are hidden, not deleted):
curl -s -X POST $A/api/admin/menu/import -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
  --data-binary @seed/menu.json

# Orders whose POS delivery failed / is not configured / still pending:
curl -s $A/api/admin/orders/attention -H "Authorization: Bearer $T"

# Staff status update (validated state machine) and POS re-send:
curl -s -X POST $A/api/admin/orders/<order-id>/status -H "Authorization: Bearer $T" -H 'Content-Type: application/json' -d '{"status":"accepted"}'
curl -s -X POST $A/api/admin/orders/<order-id>/pos/replay -H "Authorization: Bearer $T"
```

Opening hours are **not enforced** until you set them (the seed leaves `opening_hours`
null and relies on the `store_open` switch). The hours above match the site's published
"Mon–Sun 10am–2am" — confirm before enabling.

---

## 2. Going live (you do this once accounts exist)

### 2.1 Cloudflare

```bash
cd backend
npm run wrangler -- login                                
npm run wrangler -- d1 create ozzy-bites                    # copy the database_id it prints
npm run wrangler -- queues create ozzy-pos-orders
npm run wrangler -- queues create ozzy-pos-orders-dlq
```

Edit `wrangler.jsonc` → `env.production`:

- `d1_databases[0].database_id` → the id printed above
- `vars.FRONTEND_ORIGIN` → exact site origin(s), e.g. `https://ozzybites.pk,https://www.ozzybites.pk`
- `vars.PUBLIC_APP_URL`, `vars.API_BASE_URL`
- `vars.WHATSAPP_OTP_TEMPLATE_NAME` / `_LANGUAGE` (see WHATSAPP_SETUP.md)

Secrets (never in git, never in `NEXT_PUBLIC_*`):

```bash
openssl rand -base64 48 | npm run wrangler -- secret put AUTH_SECRET --env production
openssl rand -base64 48 | npm run wrangler -- secret put ADMIN_IMPORT_TOKEN --env production
npm run wrangler -- secret put WHATSAPP_PHONE_NUMBER_ID --env production
npm run wrangler -- secret put WHATSAPP_ACCESS_TOKEN --env production
npm run wrangler -- secret put WHATSAPP_VERIFY_TOKEN --env production     # optional: delivery-status webhook
npm run wrangler -- secret put WHATSAPP_APP_SECRET --env production       # optional: delivery-status webhook
# later, when the POS is known:
npm run wrangler -- secret put POS_WEBHOOK_SECRET --env production
```

Database + deploy (only when you decide to):

```bash
npm run check:prod-config
npm run db:migrate:prod
npm run db:seed:prod            # store settings + menu (review seed/store-settings.json first)
npm run wrangler -- deploy --env production
```

Give the API a custom domain on the same site as the website (e.g. `api.ozzybites.pk`
for `ozzybites.pk`) — Workers → your worker → Settings → Domains & Routes. Same-site
hosting lets the `SameSite=Lax` session cookie work everywhere, including Safari.

Verify: `curl https://api.ozzybites.pk/api/health` → `{"ok":true,"env":"production"}`
and `GET /api/admin/config-check` shows empty `errors`.

### 2.2 Website (existing Vercel project — unchanged hosting)

Add one environment variable in Vercel → Settings → Environment Variables:

```
NEXT_PUBLIC_API_BASE_URL=https://api.ozzybites.pk
```

Redeploy the site. No other frontend secrets exist.

### 2.3 Production safety built in

- `APP_ENV=production` (or any unknown value) **refuses** the mock WhatsApp provider and
  mock POS. Missing WhatsApp credentials → login returns `503 auth_unavailable`; it is
  never bypassed and OTP codes are never returned in responses.
- `DEV_FIXED_OTP` is ignored outside development/test.
- POS enabled but misconfigured → orders are still saved and marked
  `awaiting_pos_configuration`; nothing is reported as sent.
- `/api/admin/*` is disabled unless `ADMIN_IMPORT_TOKEN` (≥ 32 chars) is set.

---

## 3. Environment variables reference

| Name | Where | Required | Purpose |
|---|---|---|---|
| `APP_ENV` | var | yes | `development` / `test` / `production` (unknown ⇒ production) |
| `FRONTEND_ORIGIN` | var | yes | Exact CORS/CSRF origin allowlist, comma separated |
| `PUBLIC_APP_URL`, `API_BASE_URL` | var | info | Public URLs (documentation / future links) |
| `STORE_NAME`, `STORE_TIMEZONE`, `CURRENCY_CODE` | var | yes | Defaults; live store values come from D1 `store_settings` |
| `DEFAULT_COUNTRY_CALLING_CODE` | var | yes | `92` — local numbers like `0300…` become `+92300…` |
| `AUTH_SECRET` | **secret** | yes | HMAC key for OTP hashes / rate-limit identifiers (≥ 32 chars) |
| `WHATSAPP_PROVIDER` | var | yes | `mock` (dev only) or `meta` |
| `WHATSAPP_PHONE_NUMBER_ID` | secret | prod | Cloud API phone number id |
| `WHATSAPP_ACCESS_TOKEN` | **secret** | prod | System-user permanent token |
| `WHATSAPP_API_VERSION` | var | prod | e.g. `v21.0` (use the current Graph API version) |
| `WHATSAPP_OTP_TEMPLATE_NAME` / `_LANGUAGE` | var | prod | Approved authentication template |
| `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | secret | optional | Meta webhook (delivery statuses) |
| `DEV_FIXED_OTP` | dev var | no | Fixed code for automated tests (ignored in production) |
| `POS_ENABLED` | var | yes | `false` until the POS is integrated |
| `POS_MODE` | var | yes | `mock` (dev only) or `webhook` |
| `POS_WEBHOOK_URL` | var | POS | https endpoint of the POS |
| `POS_WEBHOOK_SECRET` | **secret** | POS | HMAC secret for outbound + inbound POS webhooks |
| `POS_TIMEOUT_MS` | var | no | Default 8000 |
| `ADMIN_IMPORT_TOKEN` | **secret** | ops | Bearer token for `/api/admin/*` |
| `NEXT_PUBLIC_API_BASE_URL` | Vercel | yes | Website → API base URL (public, not a secret) |
