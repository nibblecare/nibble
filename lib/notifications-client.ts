"use client";

/**
 * Client-side Web Push subscription helpers.
 *
 * Flow:
 *   1. registerServiceWorker() — load /sw.js (idempotent).
 *   2. subscribeToPush() — ask the browser for permission, generate a
 *      PushSubscription via the SW registration, then POST it to
 *      /api/notifications/subscribe so the cron job can find it.
 *
 * Safe to import in any client component; all checks for browser
 * support happen at runtime.
 */

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export function isPushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function currentPushPermission(): NotificationPermission {
  if (typeof Notification === "undefined") return "denied";
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    return await navigator.serviceWorker.register("/sw.js");
  } catch (err) {
    console.error("[push] sw register failed", err);
    return null;
  }
}

function urlBase64ToUint8Array(base64: string): BufferSource {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Std = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Std);
  // Allocate a fresh ArrayBuffer so the resulting view is unambiguously
  // backed by ArrayBuffer (not SharedArrayBuffer) — the PushManager
  // typings reject the SharedArrayBuffer union.
  const buf = new ArrayBuffer(raw.length);
  const arr = new Uint8Array(buf);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export type SubscribeResult =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "denied" | "no-vapid" | "error"; message?: string };

/**
 * Request permission, subscribe to push, and POST the subscription to
 * the server so the cron job can target this user.
 */
export async function subscribeToPush(): Promise<SubscribeResult> {
  if (!isPushSupported()) return { ok: false, reason: "unsupported" };
  if (!VAPID_PUBLIC_KEY) {
    console.warn("[push] NEXT_PUBLIC_VAPID_PUBLIC_KEY not set");
    return { ok: false, reason: "no-vapid" };
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return { ok: false, reason: "denied" };

    const registration =
      (await navigator.serviceWorker.getRegistration("/sw.js")) ??
      (await registerServiceWorker());
    if (!registration) return { ok: false, reason: "error", message: "no_sw" };

    await navigator.serviceWorker.ready;

    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));

    const p256dh = arrayBufferToBase64(subscription.getKey("p256dh"));
    const auth = arrayBufferToBase64(subscription.getKey("auth"));

    const res = await fetch("/api/notifications/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        p256dh,
        auth,
        userAgent: navigator.userAgent,
      }),
    });
    if (!res.ok) {
      return { ok: false, reason: "error", message: `status ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error("[push] subscribe failed", err);
    return { ok: false, reason: "error", message: (err as Error).message };
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!isPushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await registration?.pushManager.getSubscription();
    if (sub) {
      await sub.unsubscribe();
    }
    await fetch("/api/notifications/subscribe", { method: "DELETE" });
    return true;
  } catch (err) {
    console.error("[push] unsubscribe failed", err);
    return false;
  }
}
