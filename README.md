# Ozzy-Bites
# Ozzy Bites Website

Next.js restaurant site with menu, catering, ordering links, and responsive UI.

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion. Deploy on Vercel with `next build`.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Production build:

```bash
npm run build
npm start
```

## Configuration

1. Copy `.env.example` → `.env.local`
2. Fill in every `NEXT_PUBLIC_*` variable (brand, contact, social, SEO, delivery links)
3. Mirror the same variables in Vercel → Project → Settings → Environment Variables

See **TEMPLATE.md** for a full checklist of content to replace (menu data, about copy, images).

## License

MIT — see [LICENSE](LICENSE).
