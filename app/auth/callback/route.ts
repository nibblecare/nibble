/**
 * OAuth + email-confirmation callback handler.
 *
 * Supabase redirects here with a `?code=...` param after Google sign-in
 * or email confirmation. We:
 *   1. Exchange the code for a session (writes auth cookies)
 *   2. Honor the `?next=...` param if present
 *   3. Otherwise route based on onboarding state (baby row in Supabase)
 *
 * Important: we build redirect URLs from the request's `Host` header
 * (what the browser thinks it's talking to) rather than `request.url`'s
 * origin. In the dev server (`next dev -H 0.0.0.0`) those can differ,
 * and using the wrong one strands cookies on a different origin.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { onUserSignedUp } from "@/lib/email";
import { captureServerEvent } from "@/lib/posthog-server";

/**
 * Build the base URL the browser is actually using.
 * Prefers `x-forwarded-*` (set by proxies / Vercel) then falls back to
 * the `Host` header. This is what we hand to `new URL(path, baseUrl)`
 * so the resulting Location header keeps the user on the same host.
 */
function clientBaseUrl(request: NextRequest): string {
  const proto =
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "") ||
    "http";
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host;
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  const base = clientBaseUrl(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const explicitNext = url.searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(new URL("/signup?error=missing_code", base));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(
      new URL("/signup?error=server_not_configured", base),
    );
  }

  const cookiesToWrite: {
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }[] = [];

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(setList) {
        setList.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          cookiesToWrite.push({
            name,
            value,
            options: options as Record<string, unknown>,
          });
        });
      },
    },
  });

  // 1. Exchange code → session (triggers cookie writes via setAll).
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      new URL(`/signup?error=${encodeURIComponent(error.message)}`, base),
    );
  }

  // 2. Decide destination.
  let destination = explicitNext || "/dashboard";
  if (!explicitNext) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: baby } = await supabase
        .from("babies")
        .select("id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();
      destination = baby ? "/dashboard" : "/onboarding";

      // First-time signup heuristic: no baby row yet AND profile created in
      // the last 60 seconds → fire the Loops welcome event. We don't await
      // long since this isn't critical to the redirect path.
      if (!baby && user.email) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("created_at, display_name")
          .eq("id", user.id)
          .maybeSingle();
        const createdRecently =
          profile?.created_at &&
          Date.now() - new Date(profile.created_at).getTime() < 60_000;
        if (createdRecently) {
          // Fire-and-forget — never block auth redirect on email.
          // onUserSignedUp parses a real first name from displayName
          // (or falls back to no name for email-only sign-ins).
          onUserSignedUp(user.email, {
            displayName: profile?.display_name ?? null,
            tier: "free",
          }).catch((e) => console.error("[auth-callback] loops sync", e));
          captureServerEvent(user.email, "user_signed_up", {
            source: "supabase_oauth",
            display_name: profile?.display_name,
          }).catch((e) => console.error("[auth-callback] posthog", e));
        }
      }
    }
  }

  // 3. Build redirect using the browser-visible host, then stamp cookies.
  const response = NextResponse.redirect(new URL(destination, base));
  for (const { name, value, options } of cookiesToWrite) {
    response.cookies.set({ name, value, ...(options || {}) });
  }
  return response;
}
