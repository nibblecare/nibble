"use client";

import { useEffect, useState } from "react";
import { X, Check, Sparkles, Zap, Crown } from "lucide-react";
import {
  PRICING,
  PLUS_FEATURES,
  PRO_FEATURES,
} from "@/lib/constants";
import { useUser } from "@/lib/hooks";
import type { PlanType } from "@/lib/types";
import { track } from "@/lib/analytics";

type Interval = "monthly" | "annual";
type PaidTier = "plus" | "pro";

export function Paywall({
  open,
  onClose,
  reason,
  initialTier = "plus",
}: {
  open: boolean;
  onClose: () => void;
  reason?: string;
  initialTier?: PaidTier;
}) {
  const user = useUser();
  const [interval, setInterval] = useState<Interval>("monthly");
  const [loadingTier, setLoadingTier] = useState<PaidTier | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fire paywall_opened once per open. Critical funnel step — this is
  // where the user first sees pricing, before they decide to checkout.
  useEffect(() => {
    if (open) {
      track("paywall_opened", { initialTier, reason });
    }
  }, [open, initialTier, reason]);

  if (!open) return null;

  const currentTier = (user?.planType ?? "free") as PlanType;

  async function startCheckout(tier: PaidTier) {
    setError(null);
    setLoadingTier(tier);
    track("checkout_started", { tier, interval, reason });
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, interval }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        if (res.status === 401) {
          setError("Please sign in to upgrade.");
        } else if (data?.error === "stripe_not_configured") {
          setError("Payments aren't configured yet. Please try again later.");
        } else {
          setError("Couldn't start checkout. Please try again.");
        }
        return;
      }
      // Redirect to Stripe Checkout
      window.location.href = data.url;
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoadingTier(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-2xl animate-slide-up overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
      >
        {/* Header */}
        <div className="relative bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-6 pt-8">
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full bg-white/70 p-2 text-stone-600 backdrop-blur hover:bg-white"
          >
            <X size={18} />
          </button>
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-peach-500 px-3 py-1 text-xs font-semibold text-white">
            <Sparkles size={12} /> Choose your plan
          </div>
          <h2 className="font-display text-2xl font-semibold text-stone-900 sm:text-3xl">
            The right care for your baby
          </h2>
          {reason && <p className="mt-2 text-sm text-stone-700">{reason}</p>}
        </div>

        {/* Billing toggle */}
        <div className="px-6 pt-6">
          <div className="mx-auto grid max-w-xs grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
            <button
              onClick={() => setInterval("monthly")}
              className={`rounded-xl py-2.5 text-sm font-medium transition ${
                interval === "monthly"
                  ? "bg-white text-stone-900 shadow"
                  : "text-stone-600"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setInterval("annual")}
              className={`relative rounded-xl py-2.5 text-sm font-medium transition ${
                interval === "annual"
                  ? "bg-white text-stone-900 shadow"
                  : "text-stone-600"
              }`}
            >
              Annual
              <span className="ml-1 rounded-full bg-mint-200 px-1.5 py-0.5 text-[10px] font-bold text-mint-500">
                SAVE 50%
              </span>
            </button>
          </div>
        </div>

        {/* Three tiers */}
        <div className="space-y-4 p-6">
          {/* FREE */}
          <TierCard
            name="Free"
            icon={null}
            priceLabel="$0"
            subLabel="forever"
            features={[
              "Basic calorie & nutrient tracking",
              "Food logging (5 Snap & Scans/day)",
              "Daily nutrient overview",
              "7-day history",
            ]}
            cta={
              currentTier === "free" ? (
                <CurrentBadge />
              ) : (
                <span className="text-sm text-stone-500">Included</span>
              )
            }
            tone="neutral"
          />

          {/* PLUS */}
          <TierCard
            name="Plus"
            icon={<Zap size={16} />}
            priceLabel={
              interval === "monthly"
                ? `$${PRICING.plus.monthly}`
                : `$${PRICING.plus.annual}`
            }
            subLabel={interval === "monthly" ? "per month" : "per year"}
            footnote={
              interval === "annual"
                ? `Just $${(PRICING.plus.annual / 12).toFixed(2)}/mo, billed annually`
                : null
            }
            features={PLUS_FEATURES}
            highlight={initialTier === "plus"}
            tone="plus"
            cta={
              currentTier === "plus" ? (
                <CurrentBadge />
              ) : currentTier === "pro" ? (
                <span className="text-sm text-stone-500">Already on Pro</span>
              ) : (
                <button
                  onClick={() => startCheckout("plus")}
                  disabled={loadingTier !== null}
                  className="w-full rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 hover:shadow-lg disabled:opacity-60"
                >
                  {loadingTier === "plus" ? "Loading…" : "Get Plus"}
                </button>
              )
            }
          />

          {/* PRO */}
          <TierCard
            name="Pro"
            icon={<Crown size={16} />}
            priceLabel={
              interval === "monthly"
                ? `$${PRICING.pro.monthly}`
                : `$${PRICING.pro.annual}`
            }
            subLabel={interval === "monthly" ? "per month" : "per year"}
            footnote={
              interval === "annual"
                ? `Just $${(PRICING.pro.annual / 12).toFixed(2)}/mo, billed annually`
                : "Equivalent to one $150 pediatrician visit"
            }
            features={PRO_FEATURES}
            highlight={initialTier === "pro"}
            tone="pro"
            cta={
              currentTier === "pro" ? (
                <CurrentBadge />
              ) : (
                <button
                  onClick={() => startCheckout("pro")}
                  disabled={loadingTier !== null}
                  className="w-full rounded-full bg-lilac-400 py-3 font-semibold text-white shadow-md transition hover:bg-lilac-500 hover:shadow-lg disabled:opacity-60"
                >
                  {loadingTier === "pro" ? "Loading…" : "Get Pro"}
                </button>
              )
            }
          />
        </div>

        {error && (
          <div className="border-t border-stone-100 bg-amber-50 p-4 text-center text-sm font-medium text-amber-900">
            {error}
          </div>
        )}

        <div className="border-t border-stone-100 px-6 py-4 text-center">
          <button
            onClick={onClose}
            className="text-sm font-medium text-stone-500 hover:text-stone-700"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Helpers
// ============================================================

function CurrentBadge() {
  return (
    <div className="inline-flex w-full items-center justify-center rounded-full bg-mint-100 py-2.5 text-sm font-semibold text-mint-700">
      <Check size={14} className="mr-1.5" />
      Current plan
    </div>
  );
}

function TierCard({
  name,
  icon,
  priceLabel,
  subLabel,
  footnote,
  features,
  cta,
  highlight = false,
  tone,
}: {
  name: string;
  icon: React.ReactNode | null;
  priceLabel: string;
  subLabel: string;
  footnote?: string | null;
  features: string[];
  cta: React.ReactNode;
  highlight?: boolean;
  tone: "neutral" | "plus" | "pro";
}) {
  const ringClass =
    tone === "plus" && highlight
      ? "ring-2 ring-peach-400"
      : tone === "pro" && highlight
        ? "ring-2 ring-lilac-400 shadow-md shadow-lilac-200/50"
        : tone === "pro"
          ? "ring-1 ring-lilac-200"
          : "ring-1 ring-stone-200";

  const badgeClass =
    tone === "plus"
      ? "bg-peach-100 text-peach-700"
      : tone === "pro"
        ? "bg-lilac-100 text-lilac-600"
        : "bg-stone-100 text-stone-600";

  return (
    <div className={`relative rounded-2xl bg-white p-5 shadow-sm ${ringClass}`}>
      {highlight && tone === "plus" && (
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-peach-500 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
          Recommended
        </div>
      )}
      <div className="mb-3 flex items-center justify-between">
        <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
          {icon}
          {name}
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-stone-900">{priceLabel}</div>
          <div className="text-xs text-stone-500">{subLabel}</div>
        </div>
      </div>
      {footnote && (
        <p className="mb-3 text-xs text-mint-600">{footnote}</p>
      )}
      <ul className="mb-4 space-y-2">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm">
            <Check
              size={16}
              className="mt-0.5 flex-shrink-0 text-mint-500"
            />
            <span className="text-stone-800">{f}</span>
          </li>
        ))}
      </ul>
      {cta}
    </div>
  );
}
