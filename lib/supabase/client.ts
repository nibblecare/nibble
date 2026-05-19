"use client";

/**
 * Browser-side Supabase client.
 *
 * Use this in client components, hooks, and event handlers. Reads the
 * anon (public) key — RLS policies are what actually protect data.
 *
 * We explicitly configure cookie storage so the PKCE code-verifier
 * generated during signInWithOAuth survives the OAuth round-trip and
 * is readable by the server-side callback (also using cookies).
 */

import { createBrowserClient } from "@supabase/ssr";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = isSupabaseConfigured
  ? createBrowserClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: {
        flowType: "pkce",
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
      cookieOptions: {
        // Lax so cookies survive top-level navigations (which OAuth is).
        sameSite: "lax",
        // Path / so they're sent to every route, including /auth/callback.
        path: "/",
        // Don't force secure on localhost (no HTTPS). Browsers also skip
        // this when secure=true on http:, but being explicit avoids edge
        // cases.
        secure: typeof window !== "undefined" && window.location.protocol === "https:",
      },
    })
  : null;
