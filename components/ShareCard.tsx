"use client";

import { useMemo, useState } from "react";
import { Users, Copy, Check, Share2 } from "lucide-react";
import type { UserProfile } from "@/lib/types";
import { createInviteToken, buildInviteUrl } from "@/lib/share";

export function ShareCard({ user }: { user: UserProfile }) {
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  const inviteUrl = useMemo(
    () => buildInviteUrl(createInviteToken(user)),
    [user],
  );

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select & prompt
      window.prompt("Copy this invite link:", inviteUrl);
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
        title: "Join me on Nibble",
        text: `${user.displayName ?? "I"} invited you to co-parent ${(user.babies.find((b) => b.id === user.activeBabyId) ?? user.babies[0])?.name || "our baby"}'s nutrition on Nibble 🍼`,
        url: inviteUrl,
      });
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return; // user cancelled
      setShareError("Couldn't open share sheet — copied link instead.");
      copyLink();
    }
  }

  return (
    <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-sky-100 via-cream-50 to-mint-100 p-6 shadow-sm ring-1 ring-sky-200">
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-200 text-sky-500">
          <Users size={20} />
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Co-parent together
          </h2>
          <p className="text-xs text-stone-600">
            Share {(user.babies.find((b) => b.id === user.activeBabyId) ?? user.babies[0])?.name || "your baby"}'s profile with your partner.
          </p>
        </div>
      </div>

      {/* Share via native picker */}
      <button
        onClick={nativeShare}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 px-5 py-3.5 font-semibold text-white shadow-md transition hover:bg-peach-600 active:scale-[0.99]"
      >
        <Share2 size={18} />
        Share invite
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
        Your partner taps the link, accepts the invite, and gets the same baby
        profile.{" "}
        <span className="text-stone-500">
          (Demo mode: each device tracks its own meals; real-time sync requires
          backend.)
        </span>
      </p>
    </section>
  );
}
