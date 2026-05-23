"use client";

/**
 * Web Push client helpers.
 *
 * iOS quirk: Safari only allows push when the page is running as an
 * installed PWA (i.e. user added to Home Screen). Detect this and gate
 * the opt-in flow accordingly — Android Chrome works in-browser.
 *
 * Subscriptions are stored server-side in `push_subscriptions`. The
 * `nibble:push-opt-in` localStorage key records that we've already
 * shown the prompt so we don't nag.
 */

const OPT_IN_KEY = "nibble:push-opt-in";

export type OptInState =
  | "untouched"     // never prompted
  | "dismissed"     // mom said "not now"
  | "granted"       // subscribed successfully
  | "denied";       // browser permission denied

export function getOptInState(): OptInState {
  if (typeof window === "undefined") return "untouched";
  try {
    return (localStorage.getItem(OPT_IN_KEY) as OptInState) ?? "untouched";
  } catch {
    return "untouched";
  }
}

export function setOptInState(s: OptInState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OPT_IN_KEY, s);
  } catch {
    /* ignore */
  }
}

/** True if web push is potentially usable in this browser context. */
export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** iOS Safari requires the PWA to be home-screen-installed for push. */
export function isIOSDevice(): boolean {
  if (typeof window === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !/CriOS|FxiOS/.test(navigator.userAgent);
}

export function isStandalonePWA(): boolean {
  if (typeof window === "undefined") return false;
  // iOS Safari exposes navigator.standalone; everyone else uses display-mode.
  const ios = (navigator as unknown as { standalone?: boolean }).standalone === true;
  const matched = window.matchMedia("(display-mode: standalone)").matches;
  return ios || matched;
}

/** Returns "needs-install" when iOS user hasn't added to home screen. */
export function canRequestPush(): "ok" | "unsupported" | "needs-install" {
  if (!isPushSupported()) return "unsupported";
  if (isIOSDevice() && !isStandalonePWA()) return "needs-install";
  return "ok";
}

// VAPID public key — base64url. Set NEXT_PUBLIC_VAPID_PUBLIC_KEY in Vercel.
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Register the SW (idempotent), request permission, subscribe, POST to server.
 * Throws on user-denied or unsupported-platform paths.
 */
export async function subscribeToPush(opts: {
  hour: number;
  minute: number;
  timezone: string;
}): Promise<void> {
  if (!isPushSupported()) throw new Error("unsupported");
  if (!VAPID_PUBLIC_KEY) throw new Error("vapid_missing");

  // 1. Permission
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("permission_denied");

  // 2. Service worker
  const reg =
    (await navigator.serviceWorker.getRegistration("/sw.js")) ??
    (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  await navigator.serviceWorker.ready;

  // 3. Push subscription
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    // Pass the raw ArrayBuffer to dodge the TS lib's narrow type that
    // expects ArrayBuffer (not ArrayBufferLike).
    const keyBytes = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes.buffer as ArrayBuffer,
    });
  }

  // 4. Send to server
  const json = sub.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
      timezone: opts.timezone,
      hour: opts.hour,
      minute: opts.minute,
    }),
  });
  if (!res.ok) throw new Error("server_error");
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!isPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });
  }
}
