"use client";

import { useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import { useUser } from "@/lib/hooks";
import { Paywall } from "@/components/Paywall";
import { hasTierAccess, type PlanType } from "@/lib/types";

/**
 * Renders children only for users on the required tier (or higher).
 * Tier hierarchy: free < plus < pro.
 *
 * Usage:
 *   <ProGate requiredTier="plus">…</ProGate>  → Plus and Pro see content
 *   <ProGate requiredTier="pro">…</ProGate>   → only Pro sees content
 *   <ProGate>…</ProGate>                       → defaults to "plus"
 */
export function ProGate({
  children,
  reason,
  title,
  description,
  requiredTier = "plus",
}: {
  children: React.ReactNode;
  reason?: string;
  title?: string;
  description?: string;
  requiredTier?: PlanType;
}) {
  const user = useUser();
  const [paywallOpen, setPaywallOpen] = useState(false);

  const userTier = (user?.planType ?? "free") as PlanType;
  if (hasTierAccess(userTier, requiredTier)) {
    return <>{children}</>;
  }

  const defaultTitle = requiredTier === "pro" ? "Pro feature" : "Plus feature";
  const defaultDescription =
    requiredTier === "pro"
      ? "Available on Pro — unlimited AI chat and video consultations."
      : "Available on Plus — AI chat and medical image analysis.";

  return (
    <>
      <section className="rounded-3xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-8 text-center shadow-sm ring-1 ring-peach-200">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white">
          <Lock size={22} />
        </div>
        <h2 className="font-display text-xl font-semibold text-stone-900">
          {title ?? defaultTitle}
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          {description ?? defaultDescription}
        </p>
        <button
          onClick={() => setPaywallOpen(true)}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-peach-500 px-6 py-2.5 font-semibold text-white shadow-md transition hover:bg-peach-600"
        >
          <Sparkles size={14} />
          {requiredTier === "pro" ? "Unlock with Pro" : "Unlock with Plus"}
        </button>
      </section>

      <Paywall
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        reason={reason}
        initialTier={requiredTier === "pro" ? "pro" : "plus"}
      />
    </>
  );
}
