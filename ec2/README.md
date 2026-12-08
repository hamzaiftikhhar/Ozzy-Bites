# Backend + AWS helpers (simple stack)

This folder is the **only backend** for Ozzy Bites now (Express + SQLite).

| Path | Purpose |
|---|---|
| `api/` | Express server |
| `seed/menu.json` | Menu data loaded into SQLite |
| `scripts/run-local.sh` | Start API + Next together |
| `scripts/deploy-ec2-node.sh` | Deploy on Ubuntu EC2 |
| `scripts/e2e-smoke.mjs` | API end-to-end test |
| `AWS_SETUP.md` | AWS Console steps |
| `PRESENTATION.md` | Class talk track |

```bash
npm run api          # backend :8787
npm run local        # backend + frontend
npm run test:api     # smoke test (API running)
npm run deploy:ec2   # on the EC2 instance
```

OTP for class demo: **123456**

Admin panel (Next.js): `/admin`  
Login with **email + password** (seeded owner via `ADMIN_EMAIL` / `ADMIN_PASSWORD`).  
Admins can invite more staff from the **Admins** tab.

Payments are **cash only** for now (JazzCash / EasyPaisa / WhatsApp ordering removed).  
Order modes: **Delivery**, **Dine in**, **Takeaway**.
