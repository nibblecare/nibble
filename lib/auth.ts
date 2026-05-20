"use client";

/**
 * Supabase-backed auth helpers.
 *
 * Two entry points for signing in:
 *   - signInWithGoogle()      — opens Google OAuth popup, redirects through
 *                                /auth/callback on return
 *   - signInWithEmail(email)  — sends a magic link (passwordless) to the
 *                                user's email; clicking the link signs them in
 *
 * Sign-out goes through the /auth/logout server route so the cookie clears
 * server-side (important for SSR pages).
 */

import { supabase, isSupabaseConfigured } from "./supabase/client";

function appOrigin(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

/**
 * Build the callback URL, embedding `next` as a query param so the
 * server-side callback handler can honor it after exchanging the code.
 * (sessionStorage doesn't survive the OAuth round-trip into a server
 * route — query params do.)
 */
function callbackUrl(next?: string): string {
  const base = `${appOrigin()}/auth/callback`;
  if (!next) return base;
  const params = new URLSearchParams({ next });
  return `${base}?${params.toString()}`;
}

export async function signInWithGoogle(next?: string) {
  if (!supabase) throw new Error("Supabase not configured");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl(next),
      // Force Google to show the account chooser every time, even when the
      // browser has a single Google account signed in. Without this, Google
      // silently auto-selects that account and the user can't switch.
      queryParams: {
        prompt: "select_account",
      },
    },
  });
  if (error) throw error;
}

/** Email + password sign-in. Throws on failure. */
export async function signInWithPassword(email: string, password: string) {
  if (!supabase) throw new Error("Supabase not configured");
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
}

/**
 * Email + password sign-up.
 *
 * If Supabase is configured to require email confirmation (default), the
 * user must click a verification link before they can sign in. We pass
 * `emailRedirectTo` so that link brings them back to /auth/callback with
 * an active session.
 */
export async function signUpWithPassword(
  email: string,
  password: string,
  next?: string,
) {
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl(next),
    },
  });
  if (error) throw error;
  // session === null means email confirmation is required.
  return { needsConfirmation: !data.session };
}

export async function getCurrentUser() {
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getSession() {
  if (!supabase) return null;
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session;
}

export function onAuthStateChange(
  cb: (event: string, session: unknown) => void,
) {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => subscription.unsubscribe();
}

export { isSupabaseConfigured };
