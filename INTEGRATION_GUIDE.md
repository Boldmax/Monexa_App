# Monexa — Production Integration Guide

---

## OVERVIEW: What Was Built

| Layer | What's New |
|---|---|
| **Database** | PostgreSQL with full schema (users, wallets, transactions, bank accounts) |
| **Auth** | JWT login/register, email OTP verification, password reset, refresh tokens |
| **Live Rates** | CoinGecko API — real crypto prices, auto-refreshed every 30s |
| **Crypto Conversion** | Bitnob API — generates deposit addresses, confirms crypto deposits |
| **Bank Transfer** | Flutterwave API — verify accounts, send naira to any Nigerian bank |
| **Bills Payment** | VTpass API — real airtime, data, electricity, cable TV |
| **Security** | Helmet, rate limiting, input validation, transaction PIN, HTTPS enforcement |
| **Email** | Branded transactional emails for OTP, alerts, password reset |
| **Performance** | Redis caching, PM2 clustering, connection pooling |

---

## STEP 1 — Accounts to Create (All Free to Start)

Create accounts on each of these before touching code.

### A. Supabase (Database)
1. Go to **supabase.com** → Sign up free
2. Click "New Project" → choose a name → set a strong database password → save it
3. Go to **Settings → Database → Connection String**
4. Copy the URI that looks like: `postgresql://postgres:[PASSWORD]@db.xxxx.supabase.co:5432/postgres`
5. This is your `DATABASE_URL`

### B. CoinGecko (Live Rates)
1. Go to **coingecko.com/api** → Sign up free
2. No API key needed for free tier (30 calls/min is enough)
3. If you want higher limits later, get a key from the dashboard

### C. Flutterwave (Bank Transfers)
1. Go to **flutterwave.com** → Sign up for a business account
2. Provide: business name, BVN, CAC document (or use personal account for testing)
3. Go to **Settings → API Keys**
4. Copy your `Public Key`, `Secret Key`, and `Encryption Key`
5. Set a **Webhook Hash** — any long random string — save it as `FLW_WEBHOOK_SECRET`

### D. VTpass (Bill Payments)
1. Go to **vtpass.com** → Register
2. Email them to activate your account for sandbox testing
3. Go to **Profile → API** to get your username and password
4. For live, fund your VTpass wallet to process bills

### E. Bitnob (Crypto Deposits)
1. Go to **bitnob.com** → Sign up for a business account
2. Complete KYC
3. Go to **Settings → API Keys** → Generate a secret key
4. This is your `BITNOB_API_KEY`

### F. Termii (SMS OTP)
1. Go to **termii.com** → Sign up
2. Go to **Settings → API Key** → copy your key
3. Request a Sender ID called "Monexa" (takes 1–2 days to approve)
4. Until approved, use "N-Alert" as a generic sender

### G. Gmail (Email)
1. Use any Gmail account
2. Go to **myaccount.google.com → Security → 2-Step Verification → App Passwords**
3. Generate an App Password for "Mail"
4. This is your `SMTP_PASS`

---

## STEP 2 — Set Up Your .env File

Copy `server/.env.example` to `server/.env` and fill in all values:

```
# Open server/.env.example, copy it, rename to .env, and fill in:
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.XXXX.supabase.co:5432/postgres
REDIS_URL=redis://localhost:6379     # leave this if running Redis locally
JWT_SECRET=paste_a_64_character_random_string_here
JWT_REFRESH_SECRET=paste_a_different_64_character_random_string_here
FLW_SECRET_KEY=FLWSECK_TEST-xxxxxxxxxxxx
FLW_WEBHOOK_SECRET=your_chosen_random_string
VTPASS_USERNAME=your_vtpass_username
VTPASS_PASSWORD=your_vtpass_password
BITNOB_API_KEY=your_bitnob_key
TERMII_API_KEY=your_termii_key
SMTP_USER=yourgmail@gmail.com
SMTP_PASS=your_gmail_app_password
CLIENT_URL=http://localhost:3000
```

> **How to generate JWT secrets:** In any terminal run:
> `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
> Run it twice — one for JWT_SECRET, one for JWT_REFRESH_SECRET.

---

## STEP 3 — Install Redis Locally (for Development)

Redis caches live rates so the app stays fast.

**Windows:** Download from **github.com/tporadowski/redis/releases** → install → it runs as a service automatically.

**Verify it works:**
```bash
redis-cli ping
# should return: PONG
```

If you don't want Redis locally, comment out the `REDIS_URL` line in .env — the app still works, just without caching.

---

## STEP 4 — Run Database Migration

This creates all the tables in your Supabase database.

```bash
cd server
npm install
node config/migrate.js
```

You should see: `✅ Database migration complete`

If it fails, double check your `DATABASE_URL` in `.env`.

---

## STEP 5 — Start the App

**Terminal 1 (server):**
```bash
cd server
npm run dev
```

You should see:
```
✅ Database connected
🚀 Monexa API running on port 5000 [development]
```

**Terminal 2 (client):**
```bash
cd client
npm install
npm start
```

Visit http://localhost:3000 — you'll see the login page.

---

## STEP 6 — Register and Test

1. Click "Sign up" → fill in your details → click "Create Account"
2. Check your email for the 6-digit verification code
3. Enter the code on the verify page
4. You're in! The dashboard loads with your wallet (₦0 balance)

---

## STEP 7 — Testing Each Feature

### Test Live Rates
Go to "Live Rates" page. You'll see real prices from CoinGecko updating every 30 seconds.

### Test Convert (Sandbox)
1. You need a Bitnob sandbox account (use `sandboxapi.bitnob.co` URL in .env)
2. Go to Convert → select BTC → click "Get Deposit Address"
3. A real Bitcoin address is generated for your account
4. In production, users send crypto to this address; Bitnob confirms and credits your wallet

### Test Transfer (Sandbox)
1. Use Flutterwave test keys (starts with `FLWSECK_TEST-`)
2. First set a transaction PIN: go to Profile → Set PIN
3. Go to Transfer → add a bank account → send money
4. With test keys it simulates the transfer

### Test Bills (Sandbox)
1. VTpass sandbox URL: `https://sandbox.vtpass.com/api`
2. Test phone: `08011111111` for MTN airtime in sandbox
3. Any amount works in sandbox

---

## STEP 8 — Set Up Webhooks

Webhooks are how Flutterwave and Bitnob tell your server "this transaction completed."

### Flutterwave Webhook
1. In Flutterwave dashboard → **Settings → Webhooks**
2. URL: `https://your-domain.com/api/webhooks/flutterwave`
3. Secret hash: the value you put in `FLW_WEBHOOK_SECRET`

### Bitnob Webhook
1. In Bitnob dashboard → **Settings → Webhooks**
2. URL: `https://your-domain.com/api/webhooks/bitnob`

> **For local testing**, use **ngrok** (`ngrok.com`) to create a temporary public URL:
> ```bash
> ngrok http 5000
> # Paste the https://xxxx.ngrok.io URL into the webhook fields
> ```

---

## STEP 9 — Deploy to Production

### A. Push to GitHub
```bash
git init
git add .
git commit -m "Initial Monexa production build"
git remote add origin https://github.com/YOUR_USERNAME/monexa.git
git push -u origin main
```

### B. Deploy Server to Railway
1. Go to **railway.app** → New Project → Deploy from GitHub
2. Select your repo → it auto-detects Node.js
3. Set root directory to `server`
4. Go to **Variables** tab → add all your .env variables
5. Railway gives you a URL like `monexa-server.up.railway.app`

### C. Deploy Client to Vercel
1. Go to **vercel.com** → New Project → Import from GitHub
2. Set root directory to `client`
3. Build command: `npm run build`
4. Output directory: `build`
5. Add environment variable: `REACT_APP_SERVER_IP` = your Railway URL

### D. Update CLIENT_URL
In Railway variables, change `CLIENT_URL` to your Vercel URL (e.g. `https://monexa.vercel.app`)

---

## STEP 10 — Go from Sandbox to Live

When you're ready for real money:

1. **Flutterwave**: Submit business verification → swap test keys for live keys in .env
2. **VTpass**: Change `VTPASS_BASE_URL` from sandbox to `https://vtpass.com/api` → fund your VTpass wallet
3. **Bitnob**: Change `BITNOB_BASE_URL` to `https://api.bitnob.co/api/v1`
4. **NODE_ENV**: Change to `production` in Railway variables

---

## HEALTH CHECK

Visit `https://your-server-url/health` at any time to see:
```json
{
  "status": "healthy",
  "db": "connected",
  "redis": "connected",
  "uptime": "3600s"
}
```

---

## API REFERENCE (Quick)

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/register | No | Create account |
| POST | /api/auth/login | No | Login |
| GET | /api/rates | No | Live crypto rates |
| POST | /api/rates/quote | No | Get conversion quote |
| GET | /api/convert/address/:coin | Yes | Get deposit address |
| POST | /api/transfer/send | Yes | Send naira to bank |
| GET | /api/transfer/banks | Yes | List Nigerian banks |
| POST | /api/bills/pay | Yes | Pay airtime/data/bills |
| GET | /api/user/wallet | Yes | Get wallet balance |
| GET | /api/user/transactions | Yes | Transaction history |

---

## TROUBLESHOOTING

| Problem | Fix |
|---|---|
| `DATABASE_URL` connection refused | Check Supabase is active, verify the URL includes the password |
| Rates showing 0 | CoinGecko may be rate-limited; check server logs |
| Emails not sending | Check Gmail App Password (not your real password) |
| Transfer fails | Make sure you've set a transaction PIN first |
| Webhook not firing | Use ngrok for local testing; verify the URL in dashboard |
| Redis errors | App works without Redis — just disable caching by not setting REDIS_URL |

---

*For production support and advanced features (KYC, admin dashboard, analytics), contact the Monexa development team.*
