# Setup checklist

## 1. Configure environment

1. Copy `.env.example` to `.env.local`.
2. Fill in every `NEXT_PUBLIC_*` variable (branding, contact, social, SEO, delivery links, structured data).
3. Set `NEXT_PUBLIC_SITE_URL` to your production URL before you care about Open Graph and sitemap URLs.
4. Add the same variables in **Vercel → Project → Settings → Environment Variables**.

Rebuild after changing `NEXT_PUBLIC_*` values (they are inlined at build time).

## 2. Replace content that is not env-driven

| Area | What to change |
|------|----------------|
| `src/data/menuData.ts` | Menu items, prices, images |
| `src/app/about/page.tsx` | Story, team copy, long-form text |
| `public/` assets | `favicon.ico`, logos, `Truck/`, `Food/`, `Menu_Images/` as needed |
| `public/llms.txt` | Facts for AI crawlers |
| `public/manifest.json` | PWA `name` / `short_name` |
| `tailwind.config.ts` | Colors under `your.*` if you rebrand |

## 3. Deploy

Connect the repo to **Vercel** (import project → select repo). Use the default Next.js preset.

## 4. Search Console

See `GOOGLE_VERIFICATION_SETUP.md` if you use Google Search Console (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`).

## 5. License

MIT — update the copyright line in `LICENSE` if you want.
