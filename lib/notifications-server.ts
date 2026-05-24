/**
 * Server-side push notification delivery.
 *
 * Used by the daily-check cron job to send Web Push notifications
 * to opted-in Plus+ users. Never imported by the browser bundle.
 *
 * Env requirements (set in Vercel → Project Settings → Environment Variables):
 *   - VAPID_PUBLIC_KEY         (also exposed as NEXT_PUBLIC_VAPID_PUBLIC_KEY for the client)
 *   - VAPID_PRIVATE_KEY        (server-only)
 *   - VAPID_SUBJECT            (mailto: or https: URL identifying the app)
 *
 * Generate once with:
 *   npx web-push generate-vapid-keys
 */

import webpush from "web-push";

export interface PushSubscriptionRecord {
  endpoint: string;
  auth_key: string;
  p256dh_key: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:hello@nibble.care";
  if (!publicKey || !privateKey) {
    console.warn("[notifications-server] VAPID keys not configured — push disabled");
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

/**
 * Deliver a Web Push notification. Returns true on success, false on
 * any error (so callers can log without throwing and breaking a batch).
 * 410 Gone / 404 Not Found means the subscription is stale — caller
 * should delete the subscription row.
 */
export async function sendPushNotification(
  subscription: PushSubscriptionRecord,
  payload: PushPayload,
): Promise<boolean> {
  if (!ensureVapidConfigured()) return false;
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          auth: subscription.auth_key,
          p256dh: subscription.p256dh_key,
        },
      },
      JSON.stringify({
        title: payload.title,
        body: payload.body,
        url: payload.url ?? "/dashboard",
        tag: payload.tag ?? "nibble-pregnancy-insight",
      }),
      { TTL: 24 * 60 * 60 },
    );
    return true;
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    console.error(
      "[notifications-server] push failed",
      statusCode,
      (err as Error).message,
    );
    return false;
  }
}
