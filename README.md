# Ozzy-Bites
# Ozzy Bites Website

Next.js restaurant site with online ordering: menu, bucket (cart), WhatsApp-OTP sign-in,
checkout, order status and history. The ordering API lives in [`backend/`](backend/README.md)
(Cloudflare Worker + D1 + Queues).

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion. Deploy on Vercel with `next build`.
API: Cloudflare Workers, Hono, D1, Queues — see [backend/docs/SETUP.md](backend/docs/SETUP.md).

## Run locally

Node 20+ (`nvm use`).

```bash
npm install
npm --prefix backend install
cp backend/.dev.vars.example backend/.dev.vars
npm run api:setup        # local database + menu (once)
npm run api:dev          # API on http://localhost:8787   (terminal 1)
npm run dev              # site on http://localhost:3000  (terminal 2)
```

Open [http://localhost:3000](http://localhost:3000). In development the WhatsApp code is
shown on the login form (mock provider) — no Meta account needed.

Tests: `npm run test:api` (API, Workers runtime) and `npm run test:e2e` (Playwright,
full customer journey on desktop + mobile).

Production build:

```bash
npm run build
npm start
```

## Configuration

1. Copy `.env.example` → `.env.local`
2. Fill in every `NEXT_PUBLIC_*` variable (brand, contact, social, SEO, delivery links,
   and `NEXT_PUBLIC_API_BASE_URL` — the public URL of the ordering API)
3. Mirror the same variables in Vercel → Project → Settings → Environment Variables

See **TEMPLATE.md** for a full checklist of content to replace (menu data, about copy, images).

## License

MIT — see [LICENSE](LICENSE).
