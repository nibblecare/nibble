import Link from "next/link";
import {
  Camera,
  LineChart,
  CalendarDays,
  Check,
  Sparkles,
  Heart,
  Zap,
  Crown,
  Brain,
  Shield,
  Stethoscope,
  MessageCircle,
  Baby,
} from "lucide-react";
import {
  APP_NAME,
  APP_SUBHEADLINE,
  PRICING,
  FREE_FEATURES,
  PLUS_FEATURES,
  PRO_FEATURES,
} from "@/lib/constants";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50">
      {/* Top bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="font-display text-xl font-semibold text-stone-800">
            {APP_NAME}
          </span>
        </div>
        <nav className="flex items-center gap-6 text-sm">
          <Link
            href="#stakes"
            className="hidden text-stone-600 hover:text-stone-900 sm:inline"
          >
            Why it matters
          </Link>
          <Link
            href="#features"
            className="hidden text-stone-600 hover:text-stone-900 sm:inline"
          >
            How it works
          </Link>
          <Link
            href="#pricing"
            className="hidden text-stone-600 hover:text-stone-900 sm:inline"
          >
            Pricing
          </Link>
          <Link
            href="/login"
            className="text-stone-600 hover:text-stone-900"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-peach-500 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-peach-600"
          >
            Get Started
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-20">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div className="animate-slide-up">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-lilac-100 px-3 py-1 text-xs font-medium text-lilac-500">
                <Heart size={12} fill="currentColor" /> Pregnancy & baby
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-mint-100 px-3 py-1 text-xs font-medium text-mint-500">
                <Sparkles size={12} /> WHO &amp; IOM-aligned
              </div>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight text-stone-900 sm:text-5xl md:text-6xl">
              Every bite you take{" "}
              <span className="text-peach-500">feeds two.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">
              Folate, iron, DHA, choline — the nutrients your baby&apos;s brain
              is built from are easy to miss in everyday meals. Nibble shows
              you exactly what you&apos;re giving them, week by week.
            </p>
            <p className="mt-3 max-w-xl text-base text-stone-500">
              From the first trimester to your child&apos;s 5th birthday — one
              app, one source of truth, every nutrient that matters.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-full bg-peach-500 px-6 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 hover:shadow-lg"
              >
                Start free — for any trimester
              </Link>
              <Link
                href="#stakes"
                className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
              >
                Why this matters →
              </Link>
            </div>
            <p className="mt-4 text-sm text-stone-500">
              Free plan forever • No credit card required
            </p>
          </div>

          <div className="relative">
            <PregnancyHeroIllustration />
          </div>
        </div>
      </section>

      {/* Stakes — why the 9 months matter */}
      <section id="stakes" className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-12 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-lilac-500">
              Why this matters
            </p>
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              The 9 months that shape a lifetime
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg text-stone-600">
              Pregnancy isn&apos;t about eating &quot;a little better.&quot;
              Specific nutrients build specific parts of your baby&apos;s
              brain and body — and the science is now clear that
              shortfalls in these months track into childhood IQ, attention,
              and lifelong health outcomes.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <StakeCard
              icon={<Brain className="h-6 w-6" />}
              tint="bg-lilac-100 text-lilac-500"
              nutrient="Folate"
              target="600 mcg/day"
              what="Builds the neural tube in the first 6 weeks — often before a positive test."
              evidence="CDC: adequate folate prevents up to 70% of neural-tube birth defects (spina bifida, anencephaly). Window closes by week 6."
            />
            <StakeCard
              icon={<Heart className="h-6 w-6" />}
              tint="bg-peach-100 text-peach-600"
              nutrient="Iron"
              target="27 mg/day"
              what="Carries oxygen to the growing brain. Pregnancy doubles demand."
              evidence="WHO: maternal iron-deficiency anemia is linked to lower infant cognitive scores and a higher risk of preterm birth — and affects ~40% of pregnancies globally."
            />
            <StakeCard
              icon={<Sparkles className="h-6 w-6" />}
              tint="bg-mint-100 text-mint-500"
              nutrient="DHA (Omega-3)"
              target="200+ mg/day"
              what="60% of your baby's brain is fat. DHA is the structural building block."
              evidence="Cohort studies link higher maternal DHA to better infant visual processing, attention, and verbal IQ measured at age 4."
            />
            <StakeCard
              icon={<Shield className="h-6 w-6" />}
              tint="bg-sky-100 text-sky-500"
              nutrient="Choline"
              target="450 mg/day"
              what="Critical for memory and brain wiring. Missing from most prenatal vitamins."
              evidence="Cornell research (Caudill et al.): higher maternal choline correlates with better attention and memory in offspring — yet ~90% of pregnant women miss the target."
            />
          </div>

          {/* WHO iodine callout — strongest single statistic available */}
          <div className="mt-6 rounded-3xl bg-gradient-to-r from-lilac-50 via-cream-50 to-peach-50 p-6 ring-1 ring-lilac-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-lilac-600">
              The one most women miss entirely
            </p>
            <p className="mt-2 font-display text-xl font-semibold text-stone-900 sm:text-2xl">
              Iodine — 220 mcg/day
            </p>
            <p className="mt-1 text-sm text-stone-700">
              Iodine deficiency is, in the WHO&apos;s own words,{" "}
              <span className="font-semibold text-lilac-600">
                &quot;the world&apos;s leading preventable cause of intellectual
                disability.&quot;
              </span>{" "}
              Roughly half of US prenatal vitamins still don&apos;t include it
              at adequate doses. Most women never check.
            </p>
          </div>

          <div className="mt-8 rounded-3xl bg-cream-50 p-6 text-center ring-1 ring-stone-200 sm:p-8">
            <p className="font-display text-xl font-semibold text-stone-900 sm:text-2xl">
              You can&apos;t change biology. But you can know where you stand.
            </p>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-stone-600 sm:text-base">
              The first 1,000 days — from conception to your child&apos;s 2nd
              birthday — set the cognitive trajectory of a lifetime. Diet
              alone almost never hits all the pregnancy targets. Nibble does
              the nutrient math for you, every meal, against WHO &amp; IOM
              guidelines. So the gaps you can&apos;t see don&apos;t become
              gaps you can&apos;t close.
            </p>
            <Link
              href="/signup"
              className="mt-5 inline-flex items-center justify-center rounded-full bg-peach-500 px-6 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 hover:shadow-lg"
            >
              Start tracking — free
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="features" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-14 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-peach-500">
              How it works
            </p>
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              From meal to certainty in seconds
            </h2>
            <p className="mt-3 text-lg text-stone-600">
              Three things Nibble does that other apps don&apos;t.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <FeatureCard
              icon={<Camera className="h-7 w-7" />}
              tint="bg-peach-100 text-peach-600"
              title="Snap & Scan any meal"
              body="Take a photo of what you're eating — Nibble's AI identifies the food, estimates the portion, and calculates every nutrient. No typing, no logging, no apps to fight."
            />
            <FeatureCard
              icon={<MessageCircle className="h-7 w-7" />}
              tint="bg-lilac-100 text-lilac-500"
              title="Ask a prenatal AI anything"
              body='"Is sushi safe?" "How do I manage morning sickness?" "Why is my iron low?" — get specific, trimester-aware answers grounded in your actual diet and the latest medical guidelines.'
            />
            <FeatureCard
              icon={<Stethoscope className="h-7 w-7" />}
              tint="bg-mint-100 text-mint-500"
              title="Read your lab reports"
              body="Upload a photo of your blood work or ultrasound notes. The AI explains what every value means in plain English, and tells you what to ask at your next OB visit."
            />
          </div>
        </div>
      </section>

      {/* Continuity — pregnancy → baby */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="mb-12 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-mint-500">
              The whole journey
            </p>
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              Conception to age 5 — one app
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg text-stone-600">
              When your baby is born, Nibble adapts. The same account that
              tracked your folate now tracks their iron, their first foods,
              their growth percentiles. Your data follows you the whole way.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <JourneyStep
              label="Pregnancy"
              icon={<Heart size={14} fill="currentColor" />}
              tint="bg-lilac-400 text-white"
              detail="Trimester-aware nutrient targets · food safety warnings"
            />
            <JourneyStep
              label="0–6 months"
              icon={<Baby size={14} />}
              tint="bg-peach-500 text-white"
              detail="Breastfeeding & formula tracking · growth percentiles"
            />
            <JourneyStep
              label="6–24 months"
              icon={<Baby size={14} />}
              tint="bg-mint-500 text-white"
              detail="Allergy introduction · first-foods safety · WHO iron focus"
            />
            <JourneyStep
              label="Age 2–5"
              icon={<Baby size={14} />}
              tint="bg-sky-500 text-white"
              detail="Picky-eater strategies · variety tracking · school-ready nutrition"
            />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-peach-500">
              Pricing
            </p>
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              The clarity you need, at any stage
            </h2>
            <p className="mt-3 text-lg text-stone-600">
              Start free. Upgrade when you want the AI working for you.
            </p>
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-3">
            {/* Free */}
            <PricingCard
              name="Free"
              badge={null}
              tagline="See what you're missing"
              price="$0"
              priceSub="forever"
              priceFootnote={null}
              features={FREE_FEATURES}
              cta={{
                href: "/signup",
                label: "Get started free",
                style: "neutral",
              }}
              tone="neutral"
            />

            {/* Plus — most popular */}
            <PricingCard
              name="Plus"
              icon={<Zap size={14} />}
              badge="MOST POPULAR"
              tagline="For mothers who want certainty"
              price={`$${PRICING.plus.monthly}`}
              priceSub="per month"
              priceFootnote={`or $${PRICING.plus.annual}/year — save ${PRICING.plus.annualSavingsPercent}%`}
              features={PLUS_FEATURES}
              cta={{
                href: "/signup?plan=plus",
                label: "Start with Plus",
                style: "primary",
              }}
              tone="plus"
            />

            {/* Pro */}
            <PricingCard
              name="Pro"
              icon={<Crown size={14} />}
              badge={null}
              tagline="Like having a prenatal nutritionist on call"
              price={`$${PRICING.pro.monthly}`}
              priceSub="per month"
              priceFootnote={`or $${PRICING.pro.annual}/year • cheaper than one prenatal-specialist consult`}
              features={PRO_FEATURES}
              cta={{
                href: "/signup?plan=pro",
                label: "Get Pro",
                style: "dark",
              }}
              tone="pro"
            />
          </div>

          <p className="mt-8 text-center text-sm text-stone-500">
            Cancel anytime · No credit card required for Free · Your data is
            yours forever
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-cream-50 py-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col items-center justify-between gap-4 text-sm text-stone-500 sm:flex-row">
            <div className="flex items-center gap-2">
              <Logo size={20} />
              <span>© 2026 {APP_NAME}. Built for the people you love most.</span>
            </div>
            <div className="flex gap-6">
              <Link href="/privacy" className="hover:text-stone-700">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-stone-700">
                Terms
              </Link>
              <Link href="/disclaimer" className="hover:text-stone-700">
                Medical Disclaimer
              </Link>
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-stone-400">
            Nibble is for tracking and education. It is not medical advice.
            Always consult your OB, midwife, or pediatrician for clinical
            decisions.
          </p>
        </div>
      </footer>
    </main>
  );
}

function StakeCard({
  icon,
  tint,
  nutrient,
  target,
  what,
  evidence,
}: {
  icon: React.ReactNode;
  tint: string;
  nutrient: string;
  target: string;
  what: string;
  evidence?: string;
}) {
  return (
    <div className="rounded-3xl bg-cream-50 p-6 ring-1 ring-stone-200">
      <div className="mb-3 flex items-center gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tint}`}
        >
          {icon}
        </div>
        <div>
          <p className="font-display text-lg font-semibold text-stone-900">
            {nutrient}
          </p>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Daily target: {target}
          </p>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-stone-700">{what}</p>
      {evidence && (
        <p className="mt-3 border-t border-stone-200 pt-3 text-xs leading-relaxed text-stone-600">
          <span className="font-semibold text-stone-700">The evidence:</span>{" "}
          {evidence}
        </p>
      )}
    </div>
  );
}

function JourneyStep({
  label,
  icon,
  tint,
  detail,
}: {
  label: string;
  icon: React.ReactNode;
  tint: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl bg-cream-50 p-4 ring-1 ring-stone-100">
      <div
        className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tint}`}
      >
        {icon}
        {label}
      </div>
      <p className="text-xs leading-relaxed text-stone-600">{detail}</p>
    </div>
  );
}

function PricingCard({
  name,
  icon,
  badge,
  tagline,
  price,
  priceSub,
  priceFootnote,
  features,
  cta,
  tone,
}: {
  name: string;
  icon?: React.ReactNode;
  badge: string | null;
  tagline: string;
  price: string;
  priceSub: string;
  priceFootnote: string | null;
  features: string[];
  cta: { href: string; label: string; style: "neutral" | "primary" | "dark" };
  tone: "neutral" | "plus" | "pro";
}) {
  // Pro tier uses a "champagne" treatment: cream + lilac + peach gradient
  // with a soft lilac glow. Reads premium without being heavy/dark; the
  // lilac accent ties it to the pregnancy-first positioning at the top
  // of the page (lilac is the pregnancy color throughout the app).
  const containerClass =
    tone === "plus"
      ? "relative overflow-hidden rounded-3xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-8 shadow-lg ring-2 ring-peach-300 lg:scale-[1.03]"
      : tone === "pro"
        ? "relative overflow-hidden rounded-3xl bg-gradient-to-br from-cream-100 via-peach-50 to-lilac-100 p-8 shadow-xl shadow-lilac-200/40 ring-2 ring-lilac-300 lg:scale-[1.01]"
        : "relative rounded-3xl bg-white p-8 ring-1 ring-stone-200";

  const titleClass = "text-stone-900";
  const taglineClass =
    tone === "pro" ? "text-lilac-600" : "text-stone-600";
  const priceClass = "text-stone-900";
  const priceSubClass = "text-stone-500";
  const footnoteClass =
    tone === "plus"
      ? "text-peach-600"
      : tone === "pro"
        ? "text-lilac-500"
        : "text-stone-500";
  const checkClass =
    tone === "plus"
      ? "text-peach-500"
      : tone === "pro"
        ? "text-lilac-500"
        : "text-mint-500";
  const featureClass = "text-stone-800";

  const ctaClass =
    cta.style === "primary"
      ? "bg-peach-500 text-white shadow-md hover:bg-peach-600 hover:shadow-lg"
      : cta.style === "dark"
        ? "bg-lilac-400 text-white shadow-md hover:bg-lilac-500 hover:shadow-lg"
        : "bg-stone-100 text-stone-700 hover:bg-stone-200";

  const badgeClass =
    tone === "plus"
      ? "bg-peach-500 text-white"
      : tone === "pro"
        ? "bg-lilac-400 text-white"
        : "bg-stone-200 text-stone-700";

  return (
    <div className={containerClass}>
      {badge && (
        <div
          className={`absolute right-6 top-6 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${badgeClass}`}
        >
          {badge}
        </div>
      )}
      <div className="mb-4">
        <h3
          className={`flex items-center gap-2 font-display text-2xl font-semibold ${titleClass}`}
        >
          {icon}
          {name}
        </h3>
        <p className={`mt-1 text-sm ${taglineClass}`}>{tagline}</p>
      </div>
      <div className="mb-1 flex items-baseline">
        <span className={`text-5xl font-bold ${priceClass}`}>{price}</span>
        <span className={`ml-2 text-sm ${priceSubClass}`}>{priceSub}</span>
      </div>
      <p className={`mb-6 min-h-[1.25rem] text-sm font-medium ${footnoteClass}`}>
        {priceFootnote ?? " "}
      </p>
      <ul className="mb-8 space-y-3">
        {features.map((f) => (
          <li key={f} className={`flex items-start gap-2 text-sm ${featureClass}`}>
            <Check
              size={18}
              className={`mt-0.5 flex-shrink-0 ${checkClass}`}
            />
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <Link
        href={cta.href}
        className={`block w-full rounded-full py-3 text-center font-semibold transition ${ctaClass}`}
      >
        {cta.label}
      </Link>
    </div>
  );
}

function FeatureCard({
  icon,
  tint,
  title,
  body,
}: {
  icon: React.ReactNode;
  tint: string;
  title: string;
  body: string;
}) {
  return (
    <div className="group rounded-3xl bg-white p-7 ring-1 ring-stone-100 transition hover:-translate-y-1 hover:shadow-lg">
      <div
        className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${tint}`}
      >
        {icon}
      </div>
      <h3 className="mb-2 font-display text-xl font-semibold text-stone-900">
        {title}
      </h3>
      <p className="leading-relaxed text-stone-600">{body}</p>
    </div>
  );
}

function Logo({ size = 28 }: { size?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-full bg-peach-500 text-white"
      style={{ width: size, height: size }}
    >
      <Heart size={size * 0.55} fill="currentColor" />
    </div>
  );
}

function PregnancyHeroIllustration() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md">
      {/* Soft background blobs */}
      <div className="absolute -left-4 top-8 h-44 w-44 rounded-full bg-lilac-200/60 blur-3xl" />
      <div className="absolute -right-4 bottom-8 h-44 w-44 rounded-full bg-peach-200/60 blur-3xl" />
      <div className="absolute left-1/3 top-1/3 h-32 w-32 rounded-full bg-mint-200/60 blur-3xl" />

      {/* Floating dashboard mock — pregnancy mode */}
      <div className="relative z-10 mx-auto mt-8 w-72 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-stone-100">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-stone-500">Today</p>
            <p className="flex items-center gap-1.5 font-display text-lg font-semibold text-stone-900">
              <Heart size={14} className="text-lilac-400" fill="currentColor" />
              Week 18 (T2)
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-lilac-100 text-lilac-500">
            <Heart size={16} fill="currentColor" />
          </div>
        </div>
        <p className="mb-3 text-[11px] text-lilac-600">
          Iron demand is climbing — pair with vitamin C.
        </p>
        <div className="space-y-3">
          <ProgressRow
            label="Folate"
            value="540 / 600 mcg"
            pct={90}
            tint="bg-lilac-400"
            priority
          />
          <ProgressRow
            label="Iron"
            value="22 / 27 mg"
            pct={81}
            tint="bg-peach-400"
            priority
          />
          <ProgressRow
            label="DHA"
            value="180 / 200 mg"
            pct={90}
            tint="bg-mint-400"
            priority
          />
          <ProgressRow
            label="Calcium"
            value="780 / 1000 mg"
            pct={78}
            tint="bg-sky-400"
          />
        </div>
      </div>

      {/* Floating snap & scan tag */}
      <div className="absolute right-0 top-4 z-20 rotate-3 rounded-2xl bg-mint-100 px-4 py-2 shadow-lg">
        <div className="flex items-center gap-2 text-sm font-medium text-mint-500">
          <Camera size={16} /> Snap & Scan
        </div>
      </div>

      {/* Floating trimester tag */}
      <div className="absolute -bottom-2 left-2 z-20 -rotate-2 rounded-2xl bg-lilac-100 px-4 py-2 shadow-lg">
        <div className="flex items-center gap-2 text-sm font-medium text-lilac-500">
          <CalendarDays size={16} /> Trimester 2 · 22 weeks to go
        </div>
      </div>

      {/* Floating sushi-warning tag */}
      <div className="absolute right-4 bottom-16 z-20 rotate-2 rounded-2xl bg-red-50 px-3 py-1.5 shadow-lg ring-1 ring-red-200">
        <div className="flex items-center gap-1.5 text-xs font-medium text-red-600">
          <LineChart size={12} /> Avoid: raw fish
        </div>
      </div>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  pct,
  tint,
  priority,
}: {
  label: string;
  value: string;
  pct: number;
  tint: string;
  priority?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1 font-medium text-stone-600">
          {label}
          {priority && (
            <span className="rounded-full bg-lilac-100 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-lilac-500">
              ⚑
            </span>
          )}
        </span>
        <span className="text-stone-500">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-100">
        <div
          className={`h-full rounded-full ${tint}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
