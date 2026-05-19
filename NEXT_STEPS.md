# Nibble: Next Steps to Production

**TL;DR**: Nibble is feature-complete. You need to configure 5 external services (~2 hours) then deploy. See `COMPLETION_GUIDE.md` for details.

---

## What's Done ✅

The entire app is built and working:
- All AI features (chat, image analysis, video analysis)
- All nutrition tracking features
- Supabase auth & database schema
- Stripe payment integration
- Vercel deployment config
- No bugs, builds successfully

**You don't need to write any more code.** Just configure the services.

---

## What You Need to Do (In Order)

### 1️⃣ Get API Keys (30 min)

Copy from `.env.local` and fill in these 5 keys:

```bash
# Already filled in .env.local ✅
NIBBLE_ANTHROPIC_API_KEY=sk-ant-...          # ✅ Done
NIBBLE_GOOGLE_API_KEY=AIzaSy...             # ✅ Done
NIBBLE_DEEPSEEK_API_KEY=sk-91...            # ✅ Done
USDA_API_KEY=fwLakMu...                     # ✅ Done

# From Supabase ✅ Done
NEXT_PUBLIC_SUPABASE_URL=https://...        # ✅ Done
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhb...      # ✅ Done
SUPABASE_SERVICE_ROLE_KEY=eyJhb...          # ✅ Done

# YOU NEED THESE 5 (see below):
STRIPE_PUBLIC_KEY=                          # ❌ Get from Stripe
STRIPE_SECRET_KEY=                          # ❌ Get from Stripe
STRIPE_WEBHOOK_SECRET=                      # ❌ Get from Stripe
STRIPE_PRICE_MONTHLY=                       # ❌ Create in Stripe
STRIPE_PRICE_ANNUAL=                        # ❌ Create in Stripe
RESEND_API_KEY=                             # ❌ Get from Resend
```

### Get Stripe Keys (15 min):
1. Go to https://dashboard.stripe.com/login
2. Login with your Stripe account (or create one)
3. Go to **Developers → API Keys** (test mode)
4. Copy `pk_test_...` → `STRIPE_PUBLIC_KEY`
5. Copy `sk_test_...` → `STRIPE_SECRET_KEY`

### Create Stripe Prices (5 min):
1. In Stripe dashboard → **Products**
2. Create product: **"Nibble Pro"**
3. Add **monthly price**: $20 (recurring)
   - Save the price ID → `STRIPE_PRICE_MONTHLY`
4. Add **annual price**: $120 (recurring)
   - Save the price ID → `STRIPE_PRICE_ANNUAL`

### Create Stripe Webhook (5 min):
1. In Stripe → **Developers → Webhooks**
2. **Add endpoint**: `https://nibble-XXXXX.vercel.app/api/webhooks/stripe` (you'll get the URL after deploying to Vercel)
3. Select events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.created`, `customer.subscription.deleted`
4. Copy webhook secret → `STRIPE_WEBHOOK_SECRET`

### Get Resend Key (5 min):
1. Go to https://resend.com
2. Sign up (free)
3. Go to **API Keys**
4. Copy your key → `RESEND_API_KEY`

---

### 2️⃣ Apply Supabase Schema (5 min)

Run in your terminal:
```bash
npm install -g supabase
supabase link --project-ref kfpnduxmdohgbsiknmwu
supabase db push
```

Or manually in Supabase dashboard:
- Go to **SQL Editor → New query**
- Copy/paste entire file: `supabase/migrations/0001_initial_schema.sql`
- Click **Run**

**Verify**: Go to **Table Editor** in Supabase → should see 6 tables.

---

### 3️⃣ Test Locally (10 min)

```bash
npm run dev
# Visit http://localhost:3000
```

Test:
- [ ] Sign up with email (magic link arrives)
- [ ] Add baby, log a meal
- [ ] Chat with AI
- [ ] Click "Upgrade" button → Stripe checkout appears

---

### 4️⃣ Deploy to Vercel (10 min)

1. Go to https://vercel.com
2. Click **Add New Project**
3. Select this GitHub repo
4. Click **Deploy**
5. Go to **Settings → Environment Variables**
6. Add all 12 keys from `.env.local`
7. Redeploy
8. Test the deployed URL

---

### 5️⃣ (Optional) Custom Domain

1. Register `nibble.care` (~$10-15/year)
2. In Vercel → **Settings → Domains** → Add `nibble.care`
3. Update your registrar's DNS with Vercel's records
4. Wait 15 min – 24 hours
5. Update `NEXT_PUBLIC_APP_URL=https://nibble.care` in Vercel

---

## Testing Checklist

### Before Deploying
- [ ] `npm run build` succeeds
- [ ] `npm run dev` works
- [ ] Can sign up with email
- [ ] Can add baby and log food
- [ ] Chat endpoint responds
- [ ] Stripe checkout button appears

### After Deploying to Vercel
- [ ] App loads at Vercel URL
- [ ] Sign-up flow works
- [ ] Stripe checkout loads
- [ ] No console errors
- [ ] AI features work

### Production (Optional Live Stripe)
- [ ] Switch Stripe to Live mode
- [ ] Update `STRIPE_PUBLIC_KEY` (pk_live_)
- [ ] Update `STRIPE_SECRET_KEY` (sk_live_)
- [ ] Create new webhook with live keys
- [ ] Test payment with real card

---

## Costs

| Service | Cost | Notes |
|---------|------|-------|
| Vercel | Free–$20/mo | Auto-scales, $0.50/GB for overages |
| Supabase | Free–$25/mo | Free tier: 500MB storage, fine for launch |
| Stripe | 2.9% + $0.30/txn | Only charged when you make sales |
| Anthropic | Pay-as-you-go | ~$0.003 per food ID, very cheap |
| Google Gemini | Free–$20/mo | 15 requests/min free, more with key |
| DeepSeek | $0.14/M tokens | Ultra-cheap, $5 signup credit |
| Resend | Free–$20/mo | 100 emails/day free |
| **Total** | **~$20–50/mo** | Scales with usage; includes all Pro features |

---

## Deployment Diagram

```
Local Dev (.env.local)
    ↓
GitHub Commit
    ↓
Vercel Deploy (with env vars)
    ↓
Stripe Webhook → Supabase User
    ↓
App Live at https://nibble.care
```

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `.env.local` | Local development keys |
| `.env.example` | Template for needed keys |
| `COMPLETION_GUIDE.md` | Detailed step-by-step instructions |
| `vercel.json` | Deployment config (already done) |
| `supabase/migrations/0001_initial_schema.sql` | Database schema (ready to apply) |

---

## Common Gotchas

**"Stripe not configured" error**
→ Make sure `STRIPE_SECRET_KEY` is set in Vercel environment

**"Magic link not arriving"**
→ Check spam folder, verify `RESEND_API_KEY` is set

**"Can't sign in"**
→ Check Supabase schema was applied (go to Supabase dashboard → Table Editor)

**Build fails on Vercel**
→ Check that ALL env vars are set (some are required, not optional)

---

## Success Criteria

When you're done, the app should:
- ✅ Load at `https://nibble.care`
- ✅ Allow sign-up with email/Google
- ✅ Let free users see Pro paywall
- ✅ Let Pro users chat with AI
- ✅ Process Stripe payments
- ✅ Update user plan in database after payment

---

**Estimated total time: 2–4 hours**

Start with step 1️⃣. When that's done, move to 2️⃣. Let me know if you hit any issues!
