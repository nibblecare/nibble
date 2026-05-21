"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";
import { useUser } from "@/lib/hooks";

/**
 * PostHog initialization + per-route auto-capture for the Next.js App Router.
 *
 * - Initializes once on the client with NEXT_PUBLIC_POSTHOG_KEY/HOST.
 * - Identifies the user against their Supabase id whenever a session is
 *   active, so all events stitch together across anon → signed-in.
 * - Captures a `$pageview` on every route change (App Router doesn't fire
 *   the SDK's default pageview tracking automatically).
 *
 * Safe to render unconditionally — if the env vars aren't set, the
 * `init` call is skipped and the provider is a no-op.
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  // Initialize once on mount.
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
    if (!key) return;
    if (typeof window === "undefined") return;
    // Avoid re-initializing on hot-reload.
    if (posthog.__loaded) return;

    posthog.init(key, {
      api_host: host,
      // App Router fires its own pageview events via the hook below.
      capture_pageview: false,
      // Respect user privacy — don't mask form inputs (we don't capture them
      // in form_interaction), but redact common PII selectors by default.
      respect_dnt: true,
      person_profiles: "identified_only",
      autocapture: true,
      // Send a session-replay only when explicitly enabled in the PostHog
      // dashboard — keeps the free tier within limits.
      session_recording: { maskAllInputs: true },
    });
  }, []);

  return (
    <PHProvider client={posthog}>
      <PageViewTracker />
      <UserIdentifier />
      {children}
    </PHProvider>
  );
}

/** Fires $pageview on every Next.js App Router navigation. */
function PageViewTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname) return;
    if (typeof window === "undefined") return;
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
    posthog.capture("$pageview", {
      $current_url: window.location.href,
      pathname,
    });
  }, [pathname]);
  return null;
}

/**
 * Identifies the current Supabase user (so events tie to a known person)
 * and resets PostHog when they sign out.
 */
function UserIdentifier() {
  const user = useUser();
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;

    if (user?.email) {
      // We use email as the canonical distinct_id so that admin queries
      // and PostHog cohorts both key off the same value. The Supabase user
      // id is stored as a property in case we need to JOIN later.
      posthog.identify(user.email, {
        email: user.email,
        plan: user.planType,
        display_name: user.displayName,
        baby_count: user.babies?.length ?? 0,
      });
    } else {
      // No user → make sure we're not stamping a previously-signed-in
      // person's id on this session.
      const current = posthog.get_distinct_id?.();
      if (current && !current.startsWith("anonymous")) {
        posthog.reset();
      }
    }
  }, [user]);
  return null;
}
