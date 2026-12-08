# Ozzy Bites

Simple food ordering website for class / AWS EC2.

| Layer | Technology |
|---|---|
| Frontend | Next.js (React) |
| Backend | Express (Node 22) |
| Database | SQLite |
| Host | AWS EC2 (no Docker, no Cloudflare) |

## Run locally

```bash
# Node 22+
npm install
npm run api:install

# Terminal 1 — API
npm run api

# Terminal 2 — Website
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8787 npm run dev
```

Or both together:

```bash
npm run local
```

- Website: http://127.0.0.1:3000  
- API health: http://127.0.0.1:8787/api/health  
- Login OTP: **123456**

```bash
npm run test:api    # API end-to-end smoke (API must be running)
```

## Deploy on AWS EC2

See [`ec2/AWS_SETUP.md`](ec2/AWS_SETUP.md) and [`ec2/PRESENTATION.md`](ec2/PRESENTATION.md).

```bash
bash ec2/scripts/deploy-ec2-node.sh
# Share http://PUBLIC_IP:3000 with Sir
```

## Project layout

```
src/           Frontend (Next.js)
ec2/api/       Backend (Express + SQLite)
ec2/seed/      Menu JSON seed
ec2/scripts/   Local run, deploy, e2e smoke
public/        Images
```

## License

MIT — see [LICENSE](LICENSE).
