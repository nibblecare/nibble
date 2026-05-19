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
            href="#features"
            className="hidden text-stone-600 hover:text-stone-900 sm:inline"
          >
            Features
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
              <div className="inline-flex items-center gap-2 rounded-full bg-mint-100 px-3 py-1 text-xs font-medium text-mint-500">
                <Sparkles size={14} /> Powered by Claude AI
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-500">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                WHO-aligned guidelines
              </div>
            </div>
            <h1 className="font-display text-4xl font-semibold leading-tight text-stone-900 sm:text-5xl md:text-6xl">
              Your <span className="text-peach-500">AI-Powered</span>{" "}
              <br className="hidden md:block" />
              Baby Nutrition Tracker
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">
              {APP_SUBHEADLINE}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-full bg-peach-500 px-6 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 hover:shadow-lg"
              >
                Start Your Free Trial →
              </Link>
              <Link
                href="#features"
                className="inline-flex items-center justify-center rounded-full bg-white px-6 py-3 font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50"
              >
                See how it works
              </Link>
            </div>
            <p className="mt-4 text-sm text-stone-500">
              Free forever plan • No credit card required
            </p>
          </div>

          <div className="relative">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-14 text-center">
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              Everything you need, nothing you don't
            </h2>
            <p className="mt-3 text-lg text-stone-600">
              Three simple features to give you peace of mind.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <FeatureCard
              icon={<Camera className="h-7 w-7" />}
              tint="bg-peach-100 text-peach-600"
              title="Snap & Scan"
              body="Take a photo of any meal and our AI identifies the food, estimates portion size, and logs the nutrients automatically. No typing required."
            />
            <FeatureCard
              icon={<LineChart className="h-7 w-7" />}
              tint="bg-mint-100 text-mint-500"
              title="Growth Tracking"
              body="Log weight, height, and head circumference. See your baby's progress overlaid on WHO percentile curves. Share with your pediatrician in one click."
            />
            <FeatureCard
              icon={<CalendarDays className="h-7 w-7" />}
              tint="bg-sky-100 text-sky-500"
              title="Weekly Progress"
              body="A 7-day history of every meal and nutrient. Spot trends, identify gaps, and never miss a milestone."
            />
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-12 text-center">
            <h2 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-3 text-lg text-stone-600">
              Start free. Upgrade when you're ready for more.
            </p>
          </div>

          <div className="grid items-stretch gap-6 lg:grid-cols-3">
            {/* Free */}
            <PricingCard
              name="Free"
              badge={null}
              tagline="Perfect for getting started"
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
              tagline="For engaged parents who want AI guidance"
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
              tagline="Concierge-grade care for your baby"
              price={`$${PRICING.pro.monthly}`}
              priceSub="per month"
              priceFootnote={`or $${PRICING.pro.annual}/year • equivalent to one $150 pediatrician visit`}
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
            Cancel anytime · No credit card required for Free
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-cream-50 py-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col items-center justify-between gap-4 text-sm text-stone-500 sm:flex-row">
            <div className="flex items-center gap-2">
              <Logo size={20} />
              <span>© 2026 {APP_NAME}. Made with love for little ones.</span>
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
            Nibble is for tracking only and does not provide medical advice.
            Always consult your pediatrician.
          </p>
        </div>
      </footer>
    </main>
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
  const containerClass =
    tone === "plus"
      ? "relative overflow-hidden rounded-3xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-8 shadow-lg ring-2 ring-peach-300 lg:scale-[1.03]"
      : tone === "pro"
        ? "relative overflow-hidden rounded-3xl bg-stone-900 p-8 text-cream-50 shadow-lg ring-1 ring-stone-800"
        : "relative rounded-3xl bg-white p-8 ring-1 ring-stone-200";

  const titleClass = tone === "pro" ? "text-cream-50" : "text-stone-900";
  const taglineClass = tone === "pro" ? "text-stone-300" : "text-stone-600";
  const priceClass = tone === "pro" ? "text-cream-50" : "text-stone-900";
  const priceSubClass = tone === "pro" ? "text-stone-400" : "text-stone-500";
  const footnoteClass =
    tone === "plus"
      ? "text-peach-600"
      : tone === "pro"
        ? "text-mint-300"
        : "text-stone-500";
  const checkClass =
    tone === "plus"
      ? "text-peach-500"
      : tone === "pro"
        ? "text-mint-300"
        : "text-mint-500";
  const featureClass = tone === "pro" ? "text-stone-200" : "text-stone-800";

  const ctaClass =
    cta.style === "primary"
      ? "bg-peach-500 text-white shadow-md hover:bg-peach-600 hover:shadow-lg"
      : cta.style === "dark"
        ? "bg-cream-50 text-stone-900 shadow-md hover:bg-white hover:shadow-lg"
        : "bg-stone-100 text-stone-700 hover:bg-stone-200";

  const badgeClass =
    tone === "plus"
      ? "bg-peach-500 text-white"
      : tone === "pro"
        ? "bg-mint-400 text-stone-900"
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
        {priceFootnote ?? " "}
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
    <div className="group rounded-3xl bg-cream-50 p-7 transition hover:-translate-y-1 hover:shadow-lg">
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

function HeroIllustration() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-md">
      {/* Soft background blobs */}
      <div className="absolute -left-4 top-8 h-44 w-44 rounded-full bg-peach-200/60 blur-3xl" />
      <div className="absolute -right-4 bottom-8 h-44 w-44 rounded-full bg-mint-200/60 blur-3xl" />
      <div className="absolute left-1/3 top-1/3 h-32 w-32 rounded-full bg-sky-200/60 blur-3xl" />

      {/* Floating dashboard mock */}
      <div className="relative z-10 mx-auto mt-8 w-72 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-stone-100">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs text-stone-500">Today, May 10</p>
            <p className="font-display text-lg font-semibold">Emma's day</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-peach-100 text-peach-600">
            <Heart size={16} fill="currentColor" />
          </div>
        </div>
        <div className="space-y-3">
          <ProgressRow label="Calories" value="620 / 750" pct={83} tint="bg-peach-400" />
          <ProgressRow label="Protein" value="9g / 11g" pct={82} tint="bg-mint-400" />
          <ProgressRow label="Iron" value="9mg / 11mg" pct={82} tint="bg-sky-400" />
          <ProgressRow label="Calcium" value="180 / 260mg" pct={69} tint="bg-lilac-300" />
        </div>
      </div>

      {/* Floating snap & scan tag */}
      <div className="absolute right-0 top-4 z-20 rotate-3 rounded-2xl bg-mint-100 px-4 py-2 shadow-lg">
        <div className="flex items-center gap-2 text-sm font-medium text-mint-500">
          <Camera size={16} /> Snap & Scan
        </div>
      </div>

      {/* Floating growth tag */}
      <div className="absolute -bottom-2 left-2 z-20 -rotate-2 rounded-2xl bg-sky-100 px-4 py-2 shadow-lg">
        <div className="flex items-center gap-2 text-sm font-medium text-sky-500">
          <LineChart size={16} /> 65th percentile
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
}: {
  label: string;
  value: string;
  pct: number;
  tint: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-stone-600">{label}</span>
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
