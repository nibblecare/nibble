"use client";

import { useMemo, useState } from "react";
import { Gift, Copy, Check, Share2, Sparkles } from "lucide-react";
import type { UserProfile } from "@/lib/types";
import {
  buildReferralUrl,
  deriveReferralCode,
  REWARD_DAYS_PER_REFERRAL,
  daysUntilProExpires,
} from "@/lib/referrals";

export function ReferralCard({ user }: { user: UserProfile }) {
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const code = user.referralCode ?? deriveReferralCode(user.email);
  const inviterName = user.displayName ?? user.email;

  const inviteUrl = useMemo(() => buildReferralUrl(code), [code]);

  const stats = user.referralStats ?? { invitedCount: 0, monthsEarned: 0 };
  const daysRemaining = daysUntilProExpires(user);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this referral link:", inviteUrl);
    }
  }

  async function nativeShare() {
    setShareError(null);
    const isSecure =
      typeof window !== "undefined" &&
      (window.isSecureContext ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    if (!navigator.share || !isSecure) {
      setShareError(
        "iOS blocks the share sheet on HTTP. Copied link instead — try HTTPS for native share.",
      );
      copyLink();
      return;
    }

    try {
      await navigator.share({
        title: "Try Nibble",
        text: `${inviterName} invited you to Nibble — the AI baby nutrition tracker. Get a free month of Pro 🎁`,
        url: inviteUrl,
      });
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setShareError("Couldn't open share sheet — copied link instead.");
      copyLink();
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-mint-100 via-cream-50 to-peach-100 p-6 shadow-sm ring-1 ring-mint-200">
      <div className="mb-3 flex items-start gap-3">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-mint-300 text-white">
          <Gift size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Earn free Pro
          </h2>
          <p className="text-sm text-stone-600">
            Invite a friend — get <strong>1 free month of Pro</strong> for every
            new parent who joins.
          </p>
        </div>
      </div>

      {/* Stats banner */}
      {(stats.invitedCount > 0 || daysRemaining !== null) && (
        <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl bg-white/70 p-4 backdrop-blur">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-stone-500">
              Friends invited
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold text-stone-900">
              {stats.invitedCount}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-stone-500">
              Pro time earned
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold text-stone-900">
              {stats.monthsEarned}{" "}
              <span className="text-sm font-normal text-stone-500">
                {stats.monthsEarned === 1 ? "month" : "months"}
              </span>
            </p>
            {daysRemaining !== null && daysRemaining > 0 && (
              <p className="mt-0.5 text-[10px] text-stone-500">
                {daysRemaining} days remaining
              </p>
            )}
          </div>
        </div>
      )}

      {/* Reward callout */}
      <div className="mb-4 flex items-center gap-2 rounded-2xl bg-white/70 px-4 py-3 text-sm backdrop-blur">
        <Sparkles size={14} className="flex-shrink-0 text-peach-500" />
        <span className="text-stone-700">
          Each successful invite ={" "}
          <strong className="text-peach-600">
            +{REWARD_DAYS_PER_REFERRAL} days of Pro
          </strong>{" "}
          on your account.
        </span>
      </div>

      {/* Share via native picker */}
      <button
        onClick={nativeShare}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 px-5 py-3.5 font-semibold text-white shadow-md transition hover:bg-peach-600 active:scale-[0.99]"
      >
        <Share2 size={18} />
        Share referral
      </button>
      {shareError && (
        <p className="mt-2 text-xs text-amber-700">{shareError}</p>
      )}

      {/* Copy link */}
      <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white/70 p-2 ring-1 ring-stone-200 backdrop-blur">
        <input
          readOnly
          value={inviteUrl}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs text-stone-700 focus:outline-none"
        />
        <button
          onClick={copyLink}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            copied
              ? "bg-mint-400 text-white"
              : "bg-stone-900 text-white hover:bg-stone-700"
          }`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>

      <p className="mt-3 text-xs text-stone-600">
        Your code: <strong className="font-mono text-stone-800">{code}</strong>{" "}
        — only counts for brand-new Nibble users (not your co-parent).
      </p>
    </section>
  );
}
