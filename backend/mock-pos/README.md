# Local Mock POS (development only)

Simulates the restaurant POS so you can develop Ozzy Bites without the real POS vendor online.

**Architecture rule:** the frontend never talks to this mock. Only Ozzy’s API does.

```
Customer UI  →  Ozzy API  →  outbox/queue  →  Mock POS (webhook)
                      ↑
              admin menu import ← Mock POS catalog CLI
```

Production later swaps the webhook URL/secret to the real POS. Catalog import stays `POST /api/admin/menu/import` until a dedicated POS catalog push endpoint exists.

---

## Prerequisites

1. Backend running locally: `npm run api:dev` (from repo root) or `npm run dev` in `backend/`.
2. Local DB seeded: `npm run api:setup`.
3. Copy `backend/.dev.vars.example` → `backend/.dev.vars` and set:

```env
ADMIN_IMPORT_TOKEN=dev-admin-token-change-me-0123456789abcdef
DEV_FIXED_OTP=123456

# Point Ozzy at the mock order receiver (after starting mock-pos:orders):
POS_ENABLED=true
POS_MODE=webhook
POS_WEBHOOK_URL=http://127.0.0.1:8790/orders
POS_WEBHOOK_SECRET=dev-pos-webhook-secret-0123456789
```

Optional CLI overrides:

| Variable | Default | Purpose |
|---|---|---|
| `MOCK_POS_API_URL` | `http://127.0.0.1:8787` | Ozzy API base for catalog push / smoke test |
| `MOCK_POS_PORT` | `8790` | Order receiver listen port |
| `MOCK_POS_MODE` | `success` | Failure simulation (see below) |
| `MOCK_POS_ADMIN_TOKEN` | falls back to `ADMIN_IMPORT_TOKEN` | Bearer for menu import |
| `MOCK_POS_WEBHOOK_SECRET` | falls back to `POS_WEBHOOK_SECRET` | HMAC verify secret |

Do **not** set production URLs or production secrets here.

---

## Commands (from repo root)

| Script | What it does |
|---|---|
| `npm run mock-pos:orders` | Start HTTP order receiver on `:8790` |
| `npm run mock-pos:catalog` | Push current mock catalog → Ozzy admin import |
| `npm run mock-pos:update` | Mutate catalog (price/availability/add SKU/…) then push |
| `npm run mock-pos:sync` | Full catalog reconciliation push |
| `npm run mock-pos:reset` | Reset local catalog state from `seed/menu.json` |
| `npm run mock-pos:status` | Show local mock state |
| `npm run mock-pos:test` | Smoke: catalog → `/api/menu` → OTP auth → order → idempotency |
| `npm run mock-pos:help` | CLI help |

Update scenarios:

```bash
npm run mock-pos:update -- --scenario price
npm run mock-pos:update -- --scenario disable
npm run mock-pos:update -- --scenario enable
npm run mock-pos:update -- --scenario add
npm run mock-pos:update -- --scenario remove
npm run mock-pos:update -- --scenario rename
npm run mock-pos:update -- --scenario modifier
```

---

## 1. Start the mock POS (orders)

```bash
npm run mock-pos:orders
```

Health: `GET http://127.0.0.1:8790/health`  
Full catalog snapshot: `GET http://127.0.0.1:8790/catalog`

## 2. Configure Ozzy API URL

```bash
export MOCK_POS_API_URL=http://127.0.0.1:8787
```

## 3. Send the initial catalog

```bash
npm run mock-pos:catalog
```

Example output:

```
MOCK POS
--------
Catalog version: 1001
Products: 62
Categories: 12
Checksum: a1b2c3d4e5f67890

Sending catalog to:
http://127.0.0.1:8787/api/admin/menu/import

Response: 200 OK
Catalog successfully synchronized.
```

Catalog JSON uses the existing `menuImportSchema` (same as `backend/seed/menu.json`).

## 4. Change the catalog

```bash
npm run mock-pos:update
# or a specific scenario:
npm run mock-pos:update -- --scenario price
```

Then open the storefront menu — prices/availability should match the new import.

## 5. Simulate POS failures

Restart the order server with a mode:

```bash
MOCK_POS_MODE=timeout npm run mock-pos:orders
MOCK_POS_MODE=500 npm run mock-pos:orders
MOCK_POS_MODE=reject npm run mock-pos:orders
MOCK_POS_MODE=unavailable npm run mock-pos:orders
MOCK_POS_MODE=invalid npm run mock-pos:orders
MOCK_POS_MODE=duplicate npm run mock-pos:orders
MOCK_POS_MODE=delay npm run mock-pos:orders
```

| Mode | Behaviour |
|---|---|
| `success` | Accept; return `{ external_id: "MOCK-…" }` |
| `unavailable` | HTTP 503 (retryable) |
| `timeout` | Hang ~20s (triggers Ozzy timeout) |
| `500` | HTTP 500 (retryable) |
| `reject` | HTTP 422 (permanent) |
| `invalid` | HTTP 200 with unusable body |
| `duplicate` | Always ack as duplicate |
| `delay` | Sleep then accept (`MOCK_POS_DELAY_MS`) |

The server refuses to start when `NODE_ENV=production` unless `MOCK_POS_ALLOW_PROD=1` (do not use in prod).

## 6. Test an order

1. Start API + mock orders server with webhook env as above.
2. `npm run mock-pos:catalog`
3. Place an order from the UI (or `npm run mock-pos:test`).
4. Watch mock-pos logs for masked phone, items, totals, `MOCK-#####` id.
5. Ozzy stores `pos_external_id` and sets `pos_status=sent`.

Idempotency: replaying the same `Idempotency-Key` on `POST /api/orders` must return the same Ozzy order (not a second customer order). Outbox delivery also de-duplicates on `event_id`.

## 7. Stop / reset

- Stop the order server with Ctrl+C.
- Reset local mock state: `npm run mock-pos:reset`
- State lives in `backend/mock-pos/state/` (gitignored).

---

## Contracts used (do not invent new ones)

**Catalog push (Mock → Ozzy):**

`POST {MOCK_POS_API_URL}/api/admin/menu/import`  
`Authorization: Bearer {ADMIN_IMPORT_TOKEN}`  
Body: `{ categories, items, deactivate_missing }` per `menuImportSchema`.

**Order push (Ozzy → Mock):**

`POST {POS_WEBHOOK_URL}`  
Headers: `Idempotency-Key`, `X-Ozzy-Event`, `X-Ozzy-Signature`  
Body: `PosOrderPayload`  
Success response: `{ "external_id": "MOCK-10042", "success": true, ... }`

See `backend/docs/POS_INTEGRATION.md`.

---

## What still needs the real POS developer

- Live catalog API shape / auth (if different from admin import)
- Confirmed order create URL + response fields
- Whether they support inbound webhooks vs polling
- Image URLs (today website hosts media via `posMediaRegistry`)
