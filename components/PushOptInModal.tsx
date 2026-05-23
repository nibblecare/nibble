"use client";

/**
 * One-time opt-in for daily baby-voice push notifications.
 *
 * Shows on the dashboard the first time a pregnancy-mode user lands
 * there. After interaction (accept / dismiss / OS-deny), localStorage
 * remembers the answer and the modal never re-shows automatically.
 *
 * Surface decisions per platform:
 *   • Android Chrome / desktop Chrome → in-page Notification.request +
 *     PushManager.subscribe. Straightforward.
 *   • iOS Safari NOT installed as PWA → show "Add to Home Screen"
 *     instructions instead of the subscribe button; iOS web push only
 *     works for installed PWAs.
 *   • Unsupported browser → quietly bail.
 */

import { useEffect, useState } from "react";
import { Bell, X, Share, Plus, Heart, Loader2 } from "lucide-react";
import { useActiveBaby } from "@/lib/hooks";
import { hasPregnancyData } from "@/lib/types";
import {
  canRequestPush,
  getOptInState,
  setOptInState,
  subscribeToPush,
} from "@/lib/push";

const MINUTE_CHOICES = [0, 15, 30, 45] as const;

export function PushOptInModal() {
  const baby = useActiveBaby();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<"ok" | "unsupported" | "needs-install" | null>(null);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState<(typeof MINUTE_CHOICES)[number]>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!baby || !hasPregnancyData(baby)) return;
    const state = getOptInState();
    if (state !== "untouched") return;
    const p = canRequestPush();
    setPlatform(p);
    if (p === "unsupported") return; // never show
    // Defer slightly so we don't slam them with a modal on first paint.
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [baby]);

  function dismiss() {
    setOptInState("dismissed");
    setOpen(false);
  }

  async function accept() {
    setSubmitting(true);
    setError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      await subscribeToPush({ hour, minute, timezone: tz });
      setOptInState("granted");
      setOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "unknown";
      if (msg === "permission_denied") {
        setOptInState("denied");
        setError("Notifications were blocked. You can re-enable them in browser settings.");
      } else if (msg === "vapid_missing") {
        setError("Notifications aren't configured yet. Try again later.");
      } else {
        setError("Couldn't set up notifications. Try again in a moment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!open || !platform || platform === "unsupported") return null;

  // Format hour as 12-hour with am/pm for the picker label
  const hourLabel = (h: number) => {
    const am = h < 12;
    const display = h % 12 === 0 ? 12 : h % 12;
    return `${display}:`.padStart(3, " ") + `${String(minute).padStart(2, "0")} ${am ? "am" : "pm"}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={dismiss}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-br from-lilac-100 via-cream-50 to-lilac-50 p-6 text-center">
          <button
            onClick={dismiss}
            className="absolute right-3 top-3 rounded-full p-1.5 text-stone-500 hover:bg-white/40"
            aria-label="Close"
          >
            <X size={18} />
          </button>
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-lilac-300 to-lilac-500 text-white shadow-lg">
            <Heart size={28} fill="currentColor" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-stone-900">
            A daily hello from your baby
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Get a short, personal message from your baby each morning — what
            they&apos;re developing this week, a thank-you for what you ate, or
            a response to something you asked Nibble.
          </p>
        </div>

        {platform === "needs-install" ? (
          <IOSInstallHint onClose={dismiss} />
        ) : (
          <div className="space-y-5 p-6">
            {/* Time picker */}
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                When should baby say hi?
              </p>
              <div className="flex items-center gap-2">
                <select
                  value={hour}
                  onChange={(e) => setHour(Number(e.target.value))}
                  className="flex-1 rounded-xl border border-stone-200 bg-cream-50 px-3 py-3 text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
                <select
                  value={minute}
                  onChange={(e) =>
                    setMinute(Number(e.target.value) as (typeof MINUTE_CHOICES)[number])
                  }
                  className="w-24 rounded-xl border border-stone-200 bg-cream-50 px-3 py-3 text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
                >
                  {MINUTE_CHOICES.map((m) => (
                    <option key={m} value={m}>
                      :{String(m).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-[11px] text-stone-500">
                Set in your local time —{" "}
                {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}.
              </p>
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700 ring-1 ring-red-200">
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={dismiss}
                disabled={submitting}
                className="rounded-full bg-stone-100 py-3 font-semibold text-stone-700 transition hover:bg-stone-200 disabled:opacity-60"
              >
                Not now
              </button>
              <button
                onClick={accept}
                disabled={submitting}
                className="flex items-center justify-center gap-2 rounded-full bg-lilac-400 py-3 font-semibold text-white shadow-md transition hover:bg-lilac-500 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Bell size={14} />
                )}
                Yes, send daily
              </button>
            </div>

            <p className="text-center text-[11px] text-stone-500">
              You can change or turn off notifications anytime in Settings.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function IOSInstallHint({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-3 p-6">
      <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200">
        <strong>iPhone:</strong> daily messages need Nibble installed to your
        Home Screen first. It only takes a few seconds:
      </p>
      <ol className="space-y-2 text-sm text-stone-700">
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-600">
            1
          </span>
          <span>
            Tap the <Share size={14} className="inline-block align-text-bottom" />{" "}
            <strong>Share</strong> button in Safari (bottom of the screen).
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-600">
            2
          </span>
          <span>
            Scroll and tap{" "}
            <Plus size={14} className="inline-block align-text-bottom" />{" "}
            <strong>Add to Home Screen</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-stone-100 text-[10px] font-bold text-stone-600">
            3
          </span>
          <span>Open Nibble from your Home Screen, then come back here.</span>
        </li>
      </ol>
      <button
        onClick={onClose}
        className="mt-2 w-full rounded-full bg-lilac-400 py-3 font-semibold text-white shadow-md transition hover:bg-lilac-500"
      >
        Got it
      </button>
    </div>
  );
}
