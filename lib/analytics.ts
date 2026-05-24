"use client";

import posthog from "posthog-js";

/**
 * Client-side analytics façade. Wraps PostHog so callers don't import the
 * SDK directly — keeps the option to swap providers later without touching
 * every callsite. Also no-ops when PostHog isn't initialized (env var
 * missing), so dev / preview environments don't error.
 */
export function track(
  event: NibbleEvent,
  properties?: Record<string, unknown>,
): void {
  if (typeof window === "undefined") return;
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  try {
    posthog.capture(event, properties);
  } catch (e) {
    console.warn("[analytics] capture failed", event, e);
  }
}

/** All events we capture, centralized here so PostHog dashboards stay consistent. */
export type NibbleEvent =
  | "paywall_opened"
  | "checkout_started"
  | "purchase_completed"
  | "onboarding_completed"
  | "profile_added"
  | "profile_deleted"
  | "pregnancy_transitioned_to_baby"
  | "food_logged"
  | "ai_message_sent"
  | "ai_paywall_seen"
  | "notification_prompt_shown"
  | "notification_opt_in_started"
  | "notification_opt_in_success"
  | "notification_opt_in_failed"
  | "notification_opt_in_skipped"
  | "affiliate_click";
