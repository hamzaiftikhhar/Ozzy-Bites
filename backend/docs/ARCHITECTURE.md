# Architecture

```
Customer browser ──► Existing Next.js site (Vercel, unchanged hosting)
        │  fetch(credentials: 'include'), HttpOnly session cookie
        ▼
Cloudflare Worker (Hono, TypeScript)  ──►  D1 (SQLite)            — one database
        │                              ──►  WhatsApp Cloud API     — OTP template
        │                              ──►  Queue ozzy-pos-orders  (+ DLQ)
        │                                         │
        │◄── cron */5 min: outbox recovery + cleanup
        ▼                                         ▼
   Cache API (menu)                         POS (adapter: mock | signed webhook | future vendor)
```

No VPS, Redis, KV, Durable Objects, R2 or paid auth service. One Worker, one D1
database, one queue plus its dead-letter queue.

## Frontend audit → integration map

The frontend (Next.js 15 App Router, React 18, Tailwind, framer-motion) had no backend:
menu was a static TS file, cart/orders/customer details lived in `localStorage`, and
checkout opened a pre-filled WhatsApp chat.

| Existing frontend piece | Change | Backend endpoint |
|---|---|---|
| `src/data/menuData.ts` (static menu, numeric ids, size `variants`) | Kept as the seed source + type. UI now reads `MenuContext` | `GET /api/menu` |
| `MenuClient`, `MenuItemCard`, `BestsellersSection` | Read items from `useMenu()`; loading / error / store-closed states; cart lines carry `menuItemId`, `optionIds`, `unitPriceMinor` | — |
| `CartContext` (localStorage cart) | Kept. No backend calls on add/remove/qty. Old carts are resolved at checkout | — |
| `checkout/page.tsx` (3 steps, WhatsApp send) | Same steps & look. Adds WhatsApp-OTP sign-in, saved addresses, server-priced order, price/availability-change handling. "Place & send on WhatsApp" still messages the kitchen, using the server's order | `POST /api/auth/otp/*`, `PUT /api/customer/profile`, `GET/POST /api/customer/addresses`, `POST /api/orders` |
| `OrderContext` (localStorage orders, demo status) | Orders now come from the API; demo "advance status"/"mark received" removed (customers can't change status) | `GET /api/orders` |
| `order/[id]/page.tsx` | Loads the real order (by `OZ-…` number), polls every 20 s, honest POS note | `GET /api/orders/:id` |
| `track/page.tsx` | "My Orders": sign-in + server history + reorder | `GET /api/orders` |
| — (new, minimal) `account/page.tsx`, `components/auth/PhoneLogin.tsx` | Profile, addresses, sign-out, delete account | `/api/customer/*`, `/api/auth/logout` |
| `config/ordering.ts` (fee 99, free ≥ 1500, min 400, areas, payment options) | Values moved into D1 `store_settings` by the seed; browser shows API values | `GET /api/menu` (`store`) |

"Dine In" remains the frontend label; the API calls it `dine_in`. Pickup is supported by
the API but disabled in settings (the current site offers Delivery and Dine In only).

## Database (D1) — `migrations/0001_initial_schema.sql`

```
customers 1─* customer_addresses
customers 1─* sessions                (token_hash only)
customers 1─* orders 1─* order_items  (name/price/option snapshots)
                 orders 1─1 pos_outbox (event per order)
menu_categories 1─* menu_items 1─* menu_item_options
store_settings (single row: fees, minimums, areas, tax, payment methods, hours, menu_version)
otp_challenges (otp_hash only)   rate_limits (hashed keys)   pos_webhook_events (replay guard)
```

- Money: integer minor units everywhere (`price_minor`, `total_minor`…; PKR scale 2).
- Phone numbers: E.164, unique on `customers.phone_number`.
- Idempotency: `UNIQUE(customer_id, idempotency_key)` on `orders` + stored `request_hash`.
- Order history is independent of menu edits: `order_items` has no FK to `menu_items`.
- Menu options: `menu_item_options(option_group, option_name, price_delta_minor, is_required)`
  — the seeded sizes are one required "Size" group; unit price = base + delta.

## API

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | — |
| POST | `/api/auth/otp/request` | — (rate limited) |
| POST | `/api/auth/otp/verify` | — (rate limited) |
| GET | `/api/auth/me` | session |
| POST | `/api/auth/logout` | — |
| GET/PUT | `/api/customer/profile` | session |
| DELETE | `/api/customer/account` | session |
| GET/POST | `/api/customer/addresses` | session |
| PUT/DELETE | `/api/customer/addresses/:id` | session (owner) |
| GET | `/api/menu`, `/api/menu/:id` | — (cached) |
| POST | `/api/orders` | session + `Idempotency-Key` |
| GET | `/api/orders`, `/api/orders/:id` (id or `OZ-…`) | session (owner) |
| POST | `/api/webhooks/pos/status` | HMAC signature |
| GET/POST | `/api/webhooks/whatsapp` | Meta verify token / `X-Hub-Signature-256` |
| GET | `/api/admin/config-check`, `/api/admin/settings`, `/api/admin/orders/attention` | admin bearer |
| PUT | `/api/admin/settings` | admin bearer |
| POST | `/api/admin/menu/import`, `/api/admin/orders/:id/status`, `/api/admin/orders/:id/pos/replay` | admin bearer |

Errors are always `{"error":{"code","message","details?"}}`; unexpected errors become a
generic `500 internal_error` (no SQL text / stack traces).

## Authentication

1. `POST /otp/request` → normalise to E.164 (`0300…` → `+92300…`, PK mobiles only for +92)
   → per-IP (20/h) and per-phone (5/h, 10/day, 60 s cooldown) limits → 6-digit code from
   `crypto.getRandomValues` (rejection sampling) → only `HMAC-SHA256(AUTH_SECRET, id:phone:code)`
   is stored → expires in 5 min → older pending codes for that number are invalidated →
   template sent. Same response for new and existing numbers.
2. `POST /otp/verify` → active challenge → atomic attempt reservation (max 5) →
   constant-time hash compare → single-use consume (compare-and-set) → upsert customer by
   phone → previous session revoked → new 256-bit token; DB stores its SHA-256.
3. Cookie `ozb_session`: `HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=30d`.
   `/api/auth/me` restores the login on reload. Logout and account deletion revoke it.
4. CSRF: exact-origin check on every state-changing request + JSON-only bodies (forces
   CORS preflight) + SameSite cookie. CORS allows only `FRONTEND_ORIGIN` entries.

## Menu caching

1. Browser fetches `/api/menu` once per page load; cart work is local.
2. HTTP: `Cache-Control: public, max-age=60, stale-while-revalidate=300`, `ETag` → `304`.
3. Worker: per-isolate memory (60 s, zero D1 queries) → after that one single-row
   revision check (`menu_version` + `updated_at`) → Cache API entry keyed by that revision
   → full rebuild from D1 (3 queries in one batch) only when the revision changes.
4. Every menu import / settings change bumps `menu_version`, so new data is served within
   ≤ 60 s everywhere (immediately in the isolate that handled the change).
5. Checkout never uses the cache: it re-reads the specific items/options from D1.

## Checkout

Auth → schema validation (unknown fields like `total` are dropped) → idempotent replay
check → store open (manual switch + optional weekly hours in `Asia/Karachi`) → fulfilment
& payment method enabled → line count / quantity limits → items active, available,
category active → options belong to the item, ≤ 1 per group, required groups chosen →
server unit prices; `expected_unit_price_minor` from the browser only *detects* changes
→ `409 cart_changed` with structured issues → delivery address owned by the customer and
in a served area → delivery minimum → fee (free over threshold) → tax from configured
basis points (seed: 0) → one D1 transaction: order + items + outbox → enqueue.

Payment is always manual (`cash`, `jazzcash`, `easypaisa` as configured) and every
order starts `payment_status = unpaid`. No card data is collected.

## Observability

JSON log lines (`{"metric": ...}`) indexed by Workers Observability (enabled in
`wrangler.jsonc`): `http.request` (route, status, ms), `otp.requested`, `otp.send_failed`,
`auth.failure` (reason), `auth.login`, `rate_limit.blocked`, `order.submitted`,
`checkout.failed` (code), `pos.delivered`, `pos.retry`, `pos.delivery_failed`,
`pos.dead_lettered`, `pos.recovered`. No phone numbers, codes, tokens or addresses are
logged. `npx wrangler tail --env production` streams them live.

## Privacy & data retention (needs business review)

- PII stored: name, phone, optional email, delivery addresses, order notes/allergies.
- Automatic cleanup (cron): OTP challenges > 24 h, expired rate-limit rows, sessions
  expired or revoked > 7 days, webhook replay ids > 30 days.
- `DELETE /api/customer/account` (button on /account): deletes addresses, revokes
  sessions, removes name/phone/email from the customer row and strips PII from that
  customer's order snapshots; order amounts are kept for bookkeeping.
- **Decisions for the business** (not legal advice): how long to keep order history
  with personal data; whether anonymised orders satisfy your accounting/tax obligations;
  a privacy-policy update describing WhatsApp verification and data use (the existing
  `/privacy` page was not changed); whether sales tax must be charged online (tax is
  0 until configured).

## Cost estimate (≈ 10–12 concurrent checkouts, a few hundred orders/day)

Cloudflare publishes current limits/prices at developers.cloudflare.com — verify before
launch.

| Service | Free plan | Workers Paid ($5/month) | Expected use |
|---|---|---|---|
| Workers | 100k requests/day, 10 ms CPU/request | 10M req + 30M CPU-ms/month included | ~10–30 req per order + menu views — well within free |
| D1 | 5M rows read/day, 100k rows written/day, 5 GB | 25B reads / 50M writes per month | ~20–40 rows written per order |
| Queues | check current free-plan availability/limits | 1M operations/month included | ~3 ops per order |
| Cron triggers | included | included | 288 runs/day |

Expected Cloudflare bill: **$0–5/month** (Workers Paid is recommended for production for
the higher CPU budget, CPU-limit setting and guaranteed Queues). WhatsApp: Meta charges per
authentication message (see Meta's rate card for Pakistan); returning customers keep a
30-day session, so most orders need no new code. Vercel hosting is unchanged.

## Known limitations

- Real WhatsApp delivery and any real POS are **not** tested — they need accounts.
- The UI supports one required choice group per item (sizes); the API supports more.
- No staff dashboard UI; staff actions are via the admin API (curl) — by design for
  this phase.
- Rate limiting is a D1 fixed window (adequate at this scale; not a DDoS shield —
  enable Cloudflare WAF rate-limiting rules on the API hostname for that).
- Local tooling is pinned for macOS 12 (see SETUP.md).
