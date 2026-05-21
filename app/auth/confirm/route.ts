/**
 * Token-hash email confirmation handler.
 *
 * Unlike /auth/callback (which uses PKCE for OAuth flows), this route
 * handles Supabase Auth email links that carry a self-contained token
 * hash. Because the token IS the credential — no client-side verifier
 * required — confirmation works in ANY browser or device, regardless of
 * where the signup originated.
 *
 * Used by:
 *   - signup confirmation
 *   - magic link sign-in
 *   - password recovery
 *   - email change confirmation
 *   - admin invite
 *
 * Configure Supabase email templates to point at this URL:
 *   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/onboarding
 *
 * Required query params:
 *   - token_hash : the verifier from Supabase's email link
 *   - type       : "signup" | "magiclink" | "recovery" | "email_change" | "invite"
 *   - next       : (optional) relative path to redirect to after success
 */

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { onUserSignedUp } from "@/lib/email";
import { captureServerEvent } from "@/lib/posthog-server";

/** Build the user-facing base URL (honors x-forwarded-* from Vercel). */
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
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const explicitNext = url.searchParams.get("next");

  if (!tokenHash || !type) {
    return NextResponse.redirect(
      new URL("/signup?error=missing_token_hash", base),
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(
      new URL("/signup?error=server_not_configured", base),
    );
  }

  // Cookies that the Supabase client wants to set during verifyOtp must be
  // attached to the redirect response. We collect them here, then stamp
  // them onto the NextResponse below.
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

  // Verify the OTP — this exchanges the token_hash for a real session.
  // Works across browsers because the token itself is the credential
  // (no client-side PKCE verifier needed).
  const { error } = await supabase.auth.verifyOtp({
    type,
    token_hash: tokenHash,
  });
  if (error) {
    console.error("[auth/confirm] verifyOtp failed", error);
    return NextResponse.redirect(
      new URL(`/signup?error=${encodeURIComponent(error.message)}`, base),
    );
  }

  // Decide destination. For signups, send to onboarding unless `next`
  // override was set. For other types, default to dashboard.
  let destination = explicitNext;
  if (!destination) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && type === "signup") {
      // First-time signup: send to onboarding. We also fire the welcome
      // event + PostHog signup capture here (same pattern as the OAuth
      // callback uses), since email confirmation IS the moment of signup
      // completion for password-flow users.
      destination = "/onboarding";

      const { data: profile } = await supabase
        .from("profiles")
        .select("created_at, display_name")
        .eq("id", user.id)
        .maybeSingle();
      const createdRecently =
        profile?.created_at &&
        Date.now() - new Date(profile.created_at).getTime() < 60_000 * 30; // 30 min window since email confirms can lag

      if (createdRecently && user.email) {
        onUserSignedUp(user.email, {
          displayName: profile?.display_name ?? null,
          tier: "free",
        }).catch((e) => console.error("[auth/confirm] loops sync", e));
        captureServerEvent(user.email, "user_signed_up", {
          source: "email_password",
          display_name: profile?.display_name,
        }).catch((e) => console.error("[auth/confirm] posthog", e));
      }
    } else if (type === "recovery") {
      destination = "/settings/account"; // password change form
    } else {
      destination = "/dashboard";
    }
  }

  const response = NextResponse.redirect(new URL(destination, base));
  for (const { name, value, options } of cookiesToWrite) {
    response.cookies.set({ name, value, ...(options || {}) });
  }
  return response;
}
