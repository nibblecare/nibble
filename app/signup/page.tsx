"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Heart, Gift, ChevronDown } from "lucide-react";
import {
  normalizeCode,
  REWARD_DAYS_PER_REFERRAL,
} from "@/lib/referrals";
import { AuthButtons } from "@/components/AuthButtons";

/**
 * Sign-up entry point.
 *
 * Auth now flows through Supabase (Google OAuth or email magic link).
 * The previous form-based localStorage account creation has been removed —
 * profile rows are auto-created server-side via the on_auth_user_created
 * trigger. Onboarding (baby info, referral application) happens after the
 * auth callback returns the user to /onboarding.
 *
 * A pending referral code is persisted to localStorage so it survives the
 * external OAuth redirect; /onboarding picks it up and applies it.
 */
const PENDING_REF_KEY = "nibble:pending-referral";

export default function SignupPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <SignupForm />
    </Suspense>
  );
}

function LoadingShell() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream-50">
      <div className="text-stone-500">Loading...</div>
    </main>
  );
}

function SignupForm() {
  const searchParams = useSearchParams();
  const wantsPro = searchParams.get("plan") === "pro";
  const callbackError = searchParams.get("error");
  const urlRef = normalizeCode(searchParams.get("ref") ?? "");

  const [referralCode, setReferralCode] = useState(urlRef);
  const [showRefInput, setShowRefInput] = useState(!!urlRef);

  // Persist the referral code so it survives the external OAuth redirect.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const clean = normalizeCode(referralCode);
    if (clean) {
      localStorage.setItem(PENDING_REF_KEY, clean);
    } else {
      localStorage.removeItem(PENDING_REF_KEY);
    }
  }, [referralCode]);

  const nextPath = `/onboarding${wantsPro ? "?plan=pro" : ""}`;

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-12">
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="mb-8 flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900"
        >
          ← Back to home
        </Link>

        {urlRef && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-mint-100 p-4 ring-1 ring-mint-200">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-mint-300 text-white">
              <Gift size={18} />
            </div>
            <p className="text-sm text-mint-500">
              <strong>You've been invited!</strong> Sign up now and{" "}
              <strong>
                you both get {REWARD_DAYS_PER_REFERRAL} days of Pro
              </strong>{" "}
              🎁
            </p>
          </div>
        )}

        {callbackError && (
          <div className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
            Sign-in failed: {callbackError}
          </div>
        )}

        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-stone-100">
          <div className="mb-6 flex items-center justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white shadow-md">
              <Heart size={26} fill="currentColor" />
            </div>
          </div>
          <h1 className="text-center font-display text-2xl font-semibold text-stone-900">
            Create your account
          </h1>
          <p className="mt-1 text-center text-sm text-stone-500">
            Start your free trial. No credit card needed.
          </p>

          <div className="mt-8">
            <AuthButtons mode="signup" redirectTo={nextPath} />
          </div>

          {/* Optional referral code */}
          <div className="mt-6">
            {!showRefInput ? (
              <button
                type="button"
                onClick={() => setShowRefInput(true)}
                className="flex w-full items-center justify-center gap-2 text-sm font-medium text-mint-500 hover:text-mint-500/80"
              >
                <Gift size={14} />
                Have a referral code?
                <ChevronDown size={14} />
              </button>
            ) : (
              <label className="block">
                <span className="mb-1 flex items-center gap-1.5 text-sm font-medium text-stone-700">
                  <Gift size={14} className="text-mint-500" />
                  Referral code{" "}
                  <span className="text-xs font-normal text-stone-500">
                    (optional — get {REWARD_DAYS_PER_REFERRAL} days of Pro)
                  </span>
                </span>
                <input
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                  placeholder="e.g. ABC1234"
                  className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 font-mono uppercase tracking-wide text-stone-900 placeholder:text-stone-400 placeholder:font-sans placeholder:normal-case focus:border-mint-300 focus:outline-none focus:ring-2 focus:ring-mint-200"
                />
              </label>
            )}
          </div>

          <p className="mt-6 text-center text-sm text-stone-500">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-peach-600">
              Log in
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-stone-500">
          By signing up, you agree to our{" "}
          <Link href="/terms" className="underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
