# 🚀 Nibble Setup Guide

Welcome! Nibble is a **production-ready baby nutrition app** with AI features, Stripe payments, and Supabase backend. This guide gets you live in 2-4 hours.

---

## Quick Status

| Component | Status |
|-----------|--------|
| **App Code** | ✅ Complete & tested |
| **Build** | ✅ Zero errors |
| **AI Features** | ✅ Fully implemented |
| **Database Schema** | ✅ Ready to apply |
| **Stripe Integration** | ✅ Code ready, keys needed |
| **Email** | ✅ Code ready, key needed |
| **Configuration** | ⏳ Needs Stripe + Resend + DNS |
| **Deployment** | ⏳ Ready to deploy |

**You don't write code.** Just configure external services and deploy.

---

## The One Command to Check Status

```bash
npm run check-env
```

This tells you exactly which services need configuration. You should see:

```
8/14 ✓  (8 of 14 environment variables are set)

Missing:
  - STRIPE_PUBLIC_KEY
  - STRIPE_SECRET_KEY
  - STRIPE_WEBHOOK_SECRET
  - STRIPE_PRICE_MONTHLY
  - STRIPE_PRICE_ANNUAL
  - RESEND_API_KEY
```

---

## Setup Flowchart

```
1. Get Keys (30 min)
   ├─ Stripe: Public, Secret, Webhook
   ├─ Stripe Prices: Monthly, Annual
   └─ Resend: API Key

2. Configure Database (5 min)
   └─ Run: supabase db push

3. Test Locally (10 min)
   └─ npm run dev → Sign up → Try AI chat

4. Deploy to Vercel (10 min)
   └─ Push to GitHub → Auto-deploys → Add env vars

5. (Optional) Custom Domain (30 min)
   └─ Register nibble.care → Point DNS

Done! 🎉
```

---

## Detailed Guides

| Guide | Purpose | Time |
|-------|---------|------|
| **[NEXT_STEPS.md](./NEXT_STEPS.md)** | 👈 **Start here** — Quick 5-step checklist | 5 min |
| **[COMPLETION_GUIDE.md](./COMPLETION_GUIDE.md)** | Detailed step-by-step for each service | 30 min |
| **.env.example** | Template of all needed keys | 2 min |

---

## 1-Minute Setup Overview

### What You Need to Do

1. **Get 5 API keys** from external services
2. **Run one command** to apply database schema
3. **Push to GitHub** (auto-deploys to Vercel)
4. **Add environment variables** in Vercel dashboard
5. **Done!** App is live

### Services You'll Configure

| Service | What It Does | Key | Setup Time |
|---------|------------|-----|-----------|
| **Stripe** | Processes Pro subscriptions ($20/mo, $120/yr) | 3 keys | 15 min |
| **Supabase** | Database + auth | 0 keys (already set up) | 5 min |
| **Resend** | Email for magic links | 1 key | 5 min |
| **Vercel** | Hosting + deployment | 0 keys (auto) | 5 min |
| **Domain** (optional) | Custom domain (`nibble.care`) | 0 keys | 30 min |

---

## Current Environment Status

Run this to see what you have:

```bash
npm run check-env
```

**You have:**
- ✅ All AI API keys (Anthropic, Google, DeepSeek, USDA)
- ✅ Supabase keys and URL
- ✅ App URL configured

**You're missing:**
- ❌ Stripe keys (3) and prices (2)
- ❌ Resend key (1)

---

## Next Step → Read NEXT_STEPS.md

👉 Open [**NEXT_STEPS.md**](./NEXT_STEPS.md) — it's a 5-step checklist that tells you exactly what to do:

1. Get Stripe keys (15 min)
2. Apply database schema (5 min)
3. Test locally (10 min)
4. Deploy to Vercel (10 min)
5. (Optional) Custom domain (30 min)

---

## Key Files Reference

```
📁 Nibble Root
├── README_SETUP.md          👈 You are here
├── NEXT_STEPS.md            👈 Do this next
├── COMPLETION_GUIDE.md      Detailed reference
├── .env.local              Your configuration (keep secret!)
├── .env.example            Template of all keys needed
├── package.json            Scripts include `npm run check-env`
├── vercel.json             Already configured for Vercel
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql  Ready to apply
└── scripts/
    └── check-env.js        Environment validator
```

---

## Common Questions

**Q: Do I need to write any code?**
A: No. All code is done. Just configure 5 external services.

**Q: How long does this take?**
A: 2-4 hours (mostly waiting for DNS propagation). Active work is 30 min.

**Q: What if I hit an error?**
A: Check COMPLETION_GUIDE.md → Troubleshooting section.

**Q: Can I test without Stripe/Resend?**
A: Yes, locally with `npm run dev`. But deployment needs all keys.

**Q: How much will this cost per month?**
A: ~$20-50/mo (Vercel+Supabase free tier covers most). Only $X.XX per sale to Stripe.

**Q: Is the database schema already applied?**
A: No, it's defined but not deployed. Step 2 applies it.

**Q: What if I mess up the database?**
A: You can `supabase db reset` to start over (deletes all data).

---

## Troubleshooting Quick Links

- **"Stripe not configured"** → See COMPLETION_GUIDE.md section 1
- **"Table not found"** → Database schema not applied (see section 2)
- **"Magic link not arriving"** → Resend key missing (see section 3)
- **"Webhook keeps failing"** → Webhook secret wrong (see Stripe section)
- **Build fails on Vercel** → Missing env variable (run `npm run check-env`)

---

## Success Criteria

When you're done, you should:

- ✅ Get an email magic link when you sign up
- ✅ See the Pro paywall on free accounts
- ✅ Stripe checkout loads when you click Upgrade
- ✅ Payment updates your plan in the database
- ✅ Pro users can use AI features
- ✅ App is live at your domain

---

## Getting Help

1. **Environment issues?** → Run `npm run check-env`
2. **Don't know what to do next?** → Open [NEXT_STEPS.md](./NEXT_STEPS.md)
3. **Need detailed instructions?** → Read [COMPLETION_GUIDE.md](./COMPLETION_GUIDE.md)
4. **Troubleshooting?** → Search COMPLETION_GUIDE.md for your error

---

## One More Thing

The code is **production-ready right now**. You're not optimizing or debugging — just plugging in external services. 

**You've got this!** 🚀

---

👉 **Next**: Open [NEXT_STEPS.md](./NEXT_STEPS.md)
