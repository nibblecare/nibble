# Nibble 🍼

**Your AI-Powered Baby Nutrition Tracker**

A mobile-responsive nutrition tracking app for parents of infants and toddlers, inspired by MyFitnessPal but designed specifically for babies. Built with Next.js 15, TypeScript, and Tailwind.

---

## Features

### Free
- 📱 Daily nutrition dashboard with progress rings & bars
- 🥄 Food search across curated baby food database
- 📷 **Snap & Scan** — AI-powered photo identification (5/day)
- 🔍 **Barcode scanning** — Open Food Facts (3M+ products globally)
- 📈 7-day history with daily totals
- 📊 Growth tracking (weight, height, head circumference)
- ⚠️ Allergen warnings & age-appropriate choking hazard alerts

### Pro ($20/mo or $120/yr — save 50%)
- 🤖 AI meal suggestions based on nutrient gaps
- 📊 Detailed weekly reports with averages
- 🥘 Meal category breakdowns (breakfast/lunch/dinner/snack)
- 🎯 All-nutrient customization
- 📄 Pediatrician-ready PDF export

---

## Getting Started

```bash
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

### First-time flow
1. Land on the marketing page → click **Start Your Free Trial**
2. Sign up with name + email (no real auth in demo)
3. Onboarding: enter baby's name, birthdate, allergies
4. Accept the medical disclaimer
5. Land on the dashboard — start logging!

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 App Router | RSC for read-heavy pages, fast routing |
| Language | TypeScript | Type-safe nutrition data |
| Styling | Tailwind CSS | Fast iteration, baby-friendly theme tokens |
| State | localStorage (this demo) | Zero-setup; swap for Firebase Firestore in prod |
| Icons | lucide-react | Lightweight, consistent |

---

## Demo Limitations

This is a **frontend-complete demo** with localStorage persistence. To make it production-ready, swap these layers:

| Demo | Production replacement |
|---|---|
| `lib/storage.ts` (localStorage) | Firebase Firestore via Firebase Admin SDK |
| Mock auth in `signup/login` | Firebase Authentication (Email + Google) |
| Mock food search | USDA FoodData Central API + Open Food Facts |
| Simulated Snap & Scan | Vercel AI Gateway → `anthropic/claude-haiku-4-5` (vision) |
| Simulated AI suggestions | Vercel AI Gateway → `anthropic/claude-sonnet-4-6` |
| Simulated barcode scan | `@zxing/browser` + `/api/food/barcode` → Open Food Facts |
| Stripe stub | Real Stripe Checkout → webhook → `users/{uid}.planType` |

The architecture is modular — each integration point is isolated in its own `lib/` module, ready for backend wiring.

---

## Project Structure

```
app/
  (marketing)/          # Landing page
  signup/, login/, onboarding/
  dashboard/            # Today's nutrition
  log/                  # Food search
    snap/               # Snap & Scan (AI vision)
    barcode/            # Barcode scanner
  growth/               # Weight/height/head circumference
  history/              # 7-day log + weekly report
  suggestions/          # AI meal ideas (Pro)
  settings/             # Plan, profile, paywall
components/
  AppShell.tsx          # Bottom nav (mobile) + side nav (desktop)
  NutrientRing.tsx      # Animated SVG progress ring
  NutrientBar.tsx       # Linear progress bar
  Paywall.tsx           # Modal with $20/mo + $120/yr
lib/
  types.ts              # All TypeScript interfaces
  constants.ts          # Pricing, feature lists, tier limits
  storage.ts            # localStorage layer (Firestore-shaped)
  hooks.ts              # React hooks for live storage
  utils.ts              # cn(), date helpers, age calc
  nutrients/
    guidelines.ts       # WHO/AAP age-based daily targets
    safety.ts           # Choking hazards, age appropriateness
  curated-foods/
    data.ts             # ~40 hand-curated baby foods
```

---

## Safety & Compliance

- **Medical disclaimer** required during onboarding
- **Allergen warnings** matched against baby's profile
- **Choking hazard rules** for foods inappropriate for baby's age
- **GDPR-ready** — Settings page includes data export & account deletion

---

## License

Demo project — all rights reserved.
