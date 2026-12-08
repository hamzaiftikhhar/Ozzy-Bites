# Ozzy Bites — Class presentation script (5–8 minutes)

**Project:** Online food ordering website for Ozzy Bites  
**Stack:** Frontend (Next.js/React) · Backend (Node/Express) · Database (SQLite) · Cloud (AWS EC2)

---

## Slide 1 — Title

- **Ozzy Bites Ordering System**
- Team / your name
- Deployed on **AWS EC2**
- Live URL: `http://<PUBLIC_IP>:3000/`

## Slide 2 — Problem

- Restaurant needs online menu + orders
- Customers order from phone/laptop
- Kitchen needs clear order details

## Slide 3 — Solution (demo flow)

1. Open website on public IP  
2. Browse menu (loaded from **database via API**)  
3. Login with phone + OTP (`123456` in demo)  
4. Add items → checkout → order confirmed  
5. Order stored in SQLite on the server  

## Slide 4 — Architecture diagram (draw this)

```
User Browser
    ↓
EC2 Instance (Ubuntu) — NO Docker
  :3000  Frontend (Next.js)
  :8787  Backend API (Express)
            └─ SQLite DB file
```

## Slide 5 — What each part does

| Part | Role |
|---|---|
| Frontend | UI: menu, cart, login, checkout |
| Backend | Validates orders, auth, prices |
| Database | Saves customers, menu, orders |
| AWS EC2 | Virtual computer in the cloud with a public IP |

## Slide 6 — Why AWS EC2?

- Virtual server we control (install Docker, run our app)
- Public IP so Sir can open it from his laptop
- Real cloud deployment (not only localhost)

## Slide 7 — Security / demo honesty (1 sentence)

- Production apps use strong OTP (WhatsApp) and HTTPS  
- This class demo uses fixed OTP `123456` and HTTP for simplicity  

## Slide 8 — Live demo checklist

- [ ] Open `http://IP:3000/` on projector  
- [ ] Show `http://IP:8787/api/health` JSON  
- [ ] Login → OTP 123456  
- [ ] Place a dine-in order  
- [ ] Show order confirmation page  

## Slide 9 — Conclusion

- Full stack: **Frontend + Backend + Database**
- Deployed on **AWS EC2**
- Accessible via **public IP**
- Thank you / questions

---

## Questions you may get (short answers)

**Q: Where is the database?**  
A: SQLite file inside a Docker volume on the same EC2 instance.

**Q: How does frontend talk to backend?**  
A: Browser calls `/api/...` on the same IP; Nginx forwards to Express.

**Q: What if 2 people order the same time?**  
A: Each request is a separate HTTP call; orders get unique IDs; idempotency key prevents double-submit duplicates.

**Q: Free Tier?**  
A: We used a `t2.micro`/`t3.micro` Ubuntu instance and stop it when not presenting.
