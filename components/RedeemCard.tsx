"use client";

import { useState } from "react";
import { Gift, Sparkles, Check } from "lucide-react";
import {
  redeemReferralCode,
  redeemErrorMessage,
  REWARD_DAYS_PER_REFERRAL,
} from "@/lib/referrals";
import { saveUser } from "@/lib/storage";
import type { UserProfile } from "@/lib/types";

export function RedeemCard({ user }: { user: UserProfile }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already redeemed → show a thank-you state instead
  if (user.redeemedReferralCode) {
    return (
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-mint-100 text-mint-500">
            <Check size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-stone-900">
              Referral code redeemed
            </h2>
            <p className="text-xs text-stone-500">
              You redeemed{" "}
              <span className="font-mono font-semibold text-stone-700">
                {user.redeemedReferralCode}
              </span>{" "}
              — thanks! You can only redeem one code per account.
            </p>
          </div>
        </div>
      </section>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!code.trim()) return;
    setSubmitting(true);

    const result = redeemReferralCode(code, user);
    if (!result.ok) {
      setError(result.error ? redeemErrorMessage(result.error) : "Couldn't redeem.");
      setSubmitting(false);
      return;
    }
    if (result.updatedUser) {
      saveUser(result.updatedUser);
    }
    setSuccess(
      `🎉 ${result.daysAwarded ?? REWARD_DAYS_PER_REFERRAL} days of Pro added to your account!`,
    );
    setSubmitting(false);
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-peach-100 text-peach-600">
          <Gift size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Have a referral code?
          </h2>
          <p className="text-sm text-stone-600">
            Redeem a friend's code to get{" "}
            <strong>1 free month of Pro</strong>. One-time per account.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-2 space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            placeholder="Enter code (e.g. ABC1234)"
            className="min-w-0 flex-1 rounded-2xl border border-stone-200 bg-cream-50 px-4 py-3 font-mono uppercase tracking-wide text-stone-900 placeholder:font-sans placeholder:normal-case placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
          <button
            type="submit"
            disabled={submitting || !code.trim()}
            className="rounded-2xl bg-peach-500 px-6 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
          >
            <span className="flex items-center justify-center gap-2">
              <Sparkles size={16} />
              Redeem
            </span>
          </button>
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        {success && (
          <p className="rounded-xl bg-mint-100 px-3 py-2 text-sm font-medium text-mint-500">
            {success}
          </p>
        )}
      </form>
    </section>
  );
}
