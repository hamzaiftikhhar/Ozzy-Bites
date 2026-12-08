# Ozzy Bites — AWS EC2 setup (NO Docker)

**Deadline:** 20 December 2026  
**Stack:** Frontend (Next.js) + Backend (Express) + Database (SQLite) on one EC2.

> Never paste AWS passwords into chat. Change any password that was shared and enable MFA.

---

## Architecture (for class)

```
Teacher browser
      │
      ▼
http://PUBLIC_IP:3000   →  Next.js website (frontend)
http://PUBLIC_IP:8787   →  Express API (backend)
                              └── SQLite file (database)
```

| Layer | Tech |
|---|---|
| Frontend | Next.js (React) |
| Backend | Node.js + Express |
| Database | SQLite |
| Host | AWS EC2 Ubuntu |

**No Docker. No Cloudflare.** Only Node.js 22+.

---

## 1) Create EC2 (AWS Console)

1. Open [AWS Console](https://console.aws.amazon.com)
2. Region: `ap-south-1` (Mumbai) or any Free Tier region
3. **EC2 → Launch instance**
   - Name: `ozzy-bites`
   - AMI: **Ubuntu Server 24.04 LTS**
   - Type: **t2.micro** / **t3.micro**
   - Create/download a **key pair** (`.pem`)
   - Security group inbound rules:
     - SSH **22** — My IP
     - Custom TCP **3000** — Anywhere (`0.0.0.0/0`)  ← website
     - Custom TCP **8787** — Anywhere (`0.0.0.0/0`)  ← API
4. Launch → copy **Public IPv4 address**

SSH from Mac:

```bash
chmod 400 ~/Downloads/your-key.pem
ssh -i ~/Downloads/your-key.pem ubuntu@YOUR_PUBLIC_IP
```

---

## 2) Copy project to EC2

On your **laptop**:

```bash
rsync -avz -e "ssh -i ~/Downloads/your-key.pem" \
  --exclude node_modules --exclude .next --exclude .git \
  --exclude ec2/data --exclude ec2/api/node_modules \
  /Users/apple/development/Synapse_copy/ ubuntu@YOUR_PUBLIC_IP:~/ozzy/
```

---

## 3) Deploy on EC2 (Node only)

On the **EC2** machine:

```bash
# Optional on t2.micro — swap helps Next.js build
sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile

cd ~/ozzy
sudo apt-get update -y
bash ec2/scripts/deploy-ec2-node.sh
```

Open:

- Website: `http://YOUR_PUBLIC_IP:3000`
- API health: `http://YOUR_PUBLIC_IP:8787/api/health`
- Login OTP: **123456**

Share with Sir: **`http://YOUR_PUBLIC_IP:3000`**

---

## Useful commands on EC2

```bash
sudo systemctl status ozzy-api ozzy-web
sudo systemctl restart ozzy-api ozzy-web
sudo journalctl -u ozzy-api -f
sudo journalctl -u ozzy-web -f
```

Stop the instance when not presenting to save Free Tier hours.
