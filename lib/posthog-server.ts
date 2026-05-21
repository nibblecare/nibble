/**
 * Server-side PostHog client.
 *
 * Used from API routes / webhooks to capture events that happen on the
 * server (Stripe webhooks, admin actions, AI message sends after server-
 * side rate-limiting, etc.).
 *
 * Auto no-op when NEXT_PUBLIC_POSTHOG_KEY isn't set, so local dev without
 * a PostHog account doesn't error.
 *
 * Same project API key works on both client and server.
 */

import { PostHog } from "posthog-node";

let client: PostHog | null = null;

function getClient(): PostHog | null {
  if (client) return client;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
  if (!key) return null;
  client = new PostHog(key, {
    host,
    // Flush quickly — serverless functions exit fast so we can't batch.
    flushAt: 1,
    flushInterval: 0,
  });
  return client;
}

/**
 * Capture a server-side event. `distinctId` should match what the client
 * uses for `identify` — currently the user's email.
 */
export async function captureServerEvent(
  distinctId: string,
  event: string,
  properties?: Record<string, unknown>,
): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    c.capture({ distinctId, event, properties });
    await c.flush();
  } catch (e) {
    console.error("[posthog-server] capture failed", event, e);
  }
}
