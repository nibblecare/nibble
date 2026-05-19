"use client";

/**
 * Google Identity Services helper.
 * In production, set NEXT_PUBLIC_GOOGLE_CLIENT_ID in .env.local to enable real
 * Google sign-in. The button will fall back to a demo account picker without it.
 */

export interface GoogleUserInfo {
  email: string;
  name: string;
  picture?: string;
  sub: string; // Google user ID
}

export function getGoogleClientId(): string | undefined {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
}

export function isGoogleConfigured(): boolean {
  return !!getGoogleClientId();
}

/** Decode a JWT payload (no signature verification — Google signs it; for demo). */
export function decodeGoogleJwt(token: string): GoogleUserInfo | null {
  try {
    const [, payload] = token.split(".");
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(decodeURIComponent(escape(json)));
    return {
      email: data.email,
      name: data.name ?? data.given_name ?? data.email,
      picture: data.picture,
      sub: data.sub,
    };
  } catch {
    return null;
  }
}

/** Load the Google Identity Services script (once). */
let scriptLoaded: Promise<void> | null = null;

export function loadGoogleScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (scriptLoaded) return scriptLoaded;
  scriptLoaded = new Promise((resolve, reject) => {
    if ((window as unknown as { google?: unknown }).google) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
  return scriptLoaded;
}

// ===== Demo mode fallback: simulated Google account picker =====

export const DEMO_GOOGLE_ACCOUNTS: GoogleUserInfo[] = [
  {
    email: "alex.parent@gmail.com",
    name: "Alex Parker",
    picture:
      "https://api.dicebear.com/7.x/initials/svg?seed=Alex%20Parker&backgroundColor=ff8f3e",
    sub: "demo-alex",
  },
  {
    email: "sam.morgan@gmail.com",
    name: "Sam Morgan",
    picture:
      "https://api.dicebear.com/7.x/initials/svg?seed=Sam%20Morgan&backgroundColor=66bb6a",
    sub: "demo-sam",
  },
  {
    email: "jordan.lee@gmail.com",
    name: "Jordan Lee",
    picture:
      "https://api.dicebear.com/7.x/initials/svg?seed=Jordan%20Lee&backgroundColor=29b6f6",
    sub: "demo-jordan",
  },
];
