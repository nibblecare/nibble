/**
 * Server-side Supabase clients.
 *
 * Two flavors:
 *   - createServerSupabase()       — uses the user's session cookies + anon key.
 *                                     RLS applies. Use this in route handlers
 *                                     and middleware to read/write on behalf
 *                                     of the signed-in user.
 *   - createServiceRoleSupabase()  — bypasses RLS using the service role key.
 *                                     ONLY use server-side (never expose to
 *                                     the browser) for admin tasks like
 *                                     Stripe webhooks updating plan_type.
 */

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Server-side client tied to the current request's auth cookies.
 * RLS applies — queries run as the signed-in user.
 */
export async function createServerSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase env vars not configured");
  }
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component — set is a no-op there.
        }
      },
    },
  });
}

/**
 * Service-role client — bypasses RLS. NEVER expose this to the browser.
 * Use only in webhooks (Stripe) and trusted server-only tasks.
 */
export function createServiceRoleSupabase() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase service role env vars not configured");
  }
  // Service role uses the same createServerClient shape but doesn't read
  // cookies (no user context).
  return createServerClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    cookies: {
      getAll() {
        return [];
      },
      setAll() {
        /* no-op */
      },
    },
  });
}
