# Ozzy Bites ordering API

Cloudflare Worker (TypeScript + Hono) with D1, one Queue (+ DLQ) and a cron trigger.
Serves the existing Next.js site in the repo root.

- **Setup / going live:** [docs/SETUP.md](docs/SETUP.md)
- **Architecture, schema, endpoints, caching, security, costs:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **WhatsApp (Meta) account steps:** [docs/WHATSAPP_SETUP.md](docs/WHATSAPP_SETUP.md)
- **POS integration + what to ask the vendor:** [docs/POS_INTEGRATION.md](docs/POS_INTEGRATION.md)

```bash
npm install
cp .dev.vars.example .dev.vars
npm run setup:local      # local D1: migrations + menu seed
npm run dev              # http://localhost:8787 (mock WhatsApp, POS off)
npm test                 # API tests in the Workers runtime
```

```
src/
  index.ts                 Hono app + queue + cron handlers
  config.ts / env.ts       env parsing, production safety checks
  routes/                  auth, customer, menu, orders, webhooks, admin
  services/                otp, auth, customer, menu (+cache), checkout, order, pos
  providers/whatsapp/      interface, meta-whatsapp, mock-whatsapp
  providers/pos/           interface, generic-webhook, mock-pos
  middleware/              authentication, cors, csrf, rate-limit, body-limit
  validation/              zod schemas
  database/                D1 helpers + repositories
  utils/                   money, phone, crypto, idempotency, time, errors, log
migrations/                D1 SQL migrations
seed/                      generated from ../src/data/menuData.ts + ../src/config/ordering.ts
scripts/                   build-seed, wrangler wrapper (macOS 12), prod config check
tests/                     vitest + @cloudflare/vitest-pool-workers
```
