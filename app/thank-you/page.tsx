"use client";

/**
 * Post-checkout thank-you page.
 *
 * Stripe redirects here on success via:
 *   /thank-you?session_id={CHECKOUT_SESSION_ID}&tier=plus
 *
 * This page exists for three reasons:
 *   1. Clean, dedicated funnel endpoint in PostHog (purchase_completed)
 *   2. Celebratory UX moment instead of bouncing to /settings
 *   3. Give the webhook a few seconds to land the plan_type update
 *      before the user clicks through to /dashboard
 */

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Sparkles, Crown, Zap } from "lucide-react";
import { Logo } from "@/components/Logo";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import { track } from "@/lib/analytics";

function LoadingShell() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream-50">
      <div className="text-stone-500">Loading…</div>
    </main>
  );
}

export default function ThankYouPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <ThankYouInner />
    </Suspense>
  );
}

function ThankYouInner() {
  const params = useSearchParams();
  const tier = (params.get("tier") || "plus") as "plus" | "pro";
  const sessionId = params.get("session_id") || null;

  const [promptOpen, setPromptOpen] = useState(false);

  // Fire the funnel-completion event exactly once per page view.
  // PostHog auto-captures the pageview separately; this is the explicit
  // business event you can use as the funnel's final step.
  useEffect(() => {
    track("purchase_completed", {
      tier,
      stripe_session_id: sessionId,
    });
    // Surface the push opt-in a moment after the success animation —
    // helps the user link the request to the upgrade they just made.
    const t = setTimeout(() => setPromptOpen(true), 1200);
    return () => clearTimeout(t);
  }, [tier, sessionId]);

  const isPro = tier === "pro";

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <Logo size={40} priority />
          <span className="font-display text-lg font-semibold">Nibble</span>
        </div>

        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-stone-100">
          {/* Big check */}
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
              isPro
                ? "bg-gradient-to-br from-lilac-300 to-lilac-500"
                : "bg-gradient-to-br from-peach-400 to-peach-600"
            } text-white shadow-lg`}
          >
            <Check size={32} strokeWidth={3} />
          </div>

          <h1 className="mt-6 font-display text-3xl font-semibold text-stone-900">
            You&apos;re in! 🎉
          </h1>

          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-700">
            {isPro ? <Crown size={14} /> : <Zap size={14} />}
            Welcome to Nibble {isPro ? "Pro" : "Plus"}
          </p>

          <p className="mt-4 text-stone-600">
            {isPro
              ? "Unlimited AI nutrition chat, symptom video consultations, and your personal AI concierge — unlocked."
              : "Unlimited Snap & Scan, AI nutrition chat, and medical image analysis — unlocked."}
          </p>

          {/* What's next */}
          <div className="mt-6 rounded-2xl bg-cream-50 p-5 text-left ring-1 ring-stone-100">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <Sparkles size={12} />
              Try this first
            </p>
            <ul className="space-y-2 text-sm text-stone-700">
              <li className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-peach-400" />
                <span>
                  Ask the AI: <em>&quot;How&apos;s today&apos;s nutrition looking?&quot;</em>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-peach-400" />
                <span>Snap a photo of any meal for instant macro + micro breakdown</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 inline-block h-1.5 w-1.5 flex-shrink-0 rounded-full bg-peach-400" />
                <span>Upload a lab report or growth chart for plain-language analysis</span>
              </li>
            </ul>
          </div>

          <Link
            href="/dashboard"
            className={`mt-6 inline-block w-full rounded-full py-3 font-semibold text-white shadow-md transition ${
              isPro
                ? "bg-lilac-400 hover:bg-lilac-500"
                : "bg-peach-500 hover:bg-peach-600"
            }`}
          >
            Go to dashboard →
          </Link>

          <p className="mt-4 text-xs text-stone-500">
            A receipt has been emailed to you by Stripe. Manage your
            subscription anytime in{" "}
            <Link href="/settings" className="font-medium text-peach-600 hover:underline">
              Settings
            </Link>
            .
          </p>
        </div>
      </div>

      <NotificationPrompt
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        source="post_checkout"
      />
    </main>
  );
}
