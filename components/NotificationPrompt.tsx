"use client";

import { useEffect, useState } from "react";
import { Bell, X, Check } from "lucide-react";
import {
  currentPushPermission,
  isPushSupported,
  subscribeToPush,
} from "@/lib/notifications-client";
import { track } from "@/lib/analytics";

interface NotificationPromptProps {
  open: boolean;
  onClose: () => void;
  /** Where the user is in the flow (post-checkout vs settings). For analytics. */
  source: "post_checkout" | "settings" | "dashboard";
}

/**
 * Modal that asks the user to opt into daily pregnancy nutrition push
 * notifications. Shows after Plus+ checkout and from settings.
 *
 * On "Enable", calls the browser permission prompt, subscribes via the
 * service worker, and POSTs the subscription to /api/notifications/subscribe.
 */
export function NotificationPrompt({ open, onClose, source }: NotificationPromptProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      track("notification_prompt_shown", { source });
    }
  }, [open, source]);

  if (!open) return null;

  const supported = isPushSupported();
  const permission = supported ? currentPushPermission() : "denied";

  async function handleEnable() {
    setStatus("loading");
    setErrorMessage(null);
    track("notification_opt_in_started", { source });
    const result = await subscribeToPush();
    if (result.ok) {
      setStatus("success");
      track("notification_opt_in_success", { source });
      setTimeout(onClose, 1500);
      return;
    }
    setStatus("error");
    if (result.reason === "denied") {
      setErrorMessage(
        "Notifications were blocked. You can enable them later in your browser settings.",
      );
    } else if (result.reason === "unsupported") {
      setErrorMessage("Your browser doesn't support push notifications.");
    } else if (result.reason === "no-vapid") {
      setErrorMessage("Notifications aren't configured yet. Please try again later.");
    } else {
      setErrorMessage(result.message || "Something went wrong. Please try again.");
    }
    track("notification_opt_in_failed", { source, reason: result.reason });
  }

  function handleSkip() {
    track("notification_opt_in_skipped", { source });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl ring-1 ring-stone-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lilac-100 text-lilac-400">
            <Bell size={22} />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 -mt-2 rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <h2 className="mt-4 font-display text-2xl text-stone-900">
          Daily nutrition nudges
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          We&apos;ll check your nutrition each morning and send a friendly
          heads-up if anything looks low — like iron or folate — with quick
          food ideas to fix it.
        </p>

        <ul className="mt-4 space-y-2 text-sm text-stone-700">
          <li className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 flex-shrink-0 text-lilac-400" />
            One short message per day, max
          </li>
          <li className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 flex-shrink-0 text-lilac-400" />
            Trimester-specific guidance
          </li>
          <li className="flex items-start gap-2">
            <Check size={16} className="mt-0.5 flex-shrink-0 text-lilac-400" />
            Turn off any time in settings
          </li>
        </ul>

        {status === "error" && errorMessage && (
          <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
            {errorMessage}
          </p>
        )}

        {status === "success" && (
          <p className="mt-4 rounded-xl bg-mint-50 px-3 py-2 text-xs text-mint-700 ring-1 ring-mint-200">
            All set — you&apos;ll hear from us tomorrow morning.
          </p>
        )}

        {!supported ? (
          <p className="mt-4 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600 ring-1 ring-stone-200">
            Your browser doesn&apos;t support push notifications. Try Chrome
            or Safari on a recent device.
          </p>
        ) : permission === "denied" ? (
          <p className="mt-4 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600 ring-1 ring-stone-200">
            Notifications are blocked. Open your browser settings for
            nibble.care and allow notifications, then try again.
          </p>
        ) : (
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleSkip}
              className="flex-1 rounded-2xl border border-stone-200 px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50"
              disabled={status === "loading"}
            >
              Not now
            </button>
            <button
              type="button"
              onClick={handleEnable}
              disabled={status === "loading" || status === "success"}
              className="flex-1 rounded-2xl bg-lilac-300 px-4 py-3 text-sm font-semibold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60"
            >
              {status === "loading" ? "Enabling…" : "Enable"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
