"use client";

/**
 * Auth UI: Google OAuth button + email/password form.
 *
 *  - Click "Continue with Google" → OAuth redirect → /auth/callback
 *  - Email + password:
 *      mode="signup" → signUpWithPassword (may require email confirmation)
 *      mode="signin" → signInWithPassword (immediate session)
 *
 * The `redirectTo` prop travels through OAuth + email confirmation links
 * as the `next` query param so /auth/callback knows where to land.
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, AlertTriangle, Mail } from "lucide-react";
import {
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  isSupabaseConfigured,
} from "@/lib/auth";

interface Props {
  mode: "signin" | "signup";
  /** Where to land after auth completes — passed via ?next= to callback. */
  redirectTo?: string;
}

export function AuthButtons({ mode, redirectTo = "/onboarding" }: Props) {
  const router = useRouter();
  const configured = isSupabaseConfigured;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  if (!configured) {
    return (
      <div className="rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
        <div className="flex items-start gap-2">
          <AlertTriangle size={16} className="mt-0.5 text-amber-600" />
          <div className="text-sm text-amber-700">
            <p className="font-semibold">Auth not configured</p>
            <p className="mt-1 text-xs">
              Set <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
              and{" "}
              <code className="rounded bg-amber-100 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
              in <code className="rounded bg-amber-100 px-1">.env.local</code>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  async function handleGoogle() {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle(redirectTo);
      // Browser navigates away — nothing more to do here.
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setError(null);
    setBusy("email");
    try {
      if (mode === "signup") {
        const { needsConfirmation: nc } = await signUpWithPassword(
          email.trim(),
          password,
          redirectTo,
        );
        if (nc) {
          setNeedsConfirmation(true);
          setBusy(null);
          return;
        }
        // Immediate session (email confirmation disabled in Supabase).
        router.push(redirectTo);
      } else {
        await signInWithPassword(email.trim(), password);
        router.push(redirectTo);
      }
    } catch (e) {
      setError(prettifyError((e as Error).message));
      setBusy(null);
    }
  }

  if (needsConfirmation) {
    return (
      <div className="rounded-2xl bg-mint-50 p-4 text-center ring-1 ring-mint-200">
        <Mail size={20} className="mx-auto mb-2 text-mint-500" />
        <p className="font-display text-sm font-semibold text-stone-900">
          Check your inbox
        </p>
        <p className="mt-1 text-xs text-stone-600">
          We sent a confirmation link to <strong>{email}</strong>. Click it to
          activate your account, then sign in.
        </p>
      </div>
    );
  }

  const googleLabel =
    mode === "signup" ? "Sign up with Google" : "Continue with Google";
  const emailLabel = mode === "signup" ? "Create account" : "Log in";

  return (
    <div className="space-y-4">
      {/* Google */}
      <button
        type="button"
        onClick={handleGoogle}
        disabled={busy !== null}
        className="flex w-full items-center justify-center gap-3 rounded-full bg-white px-4 py-3 text-sm font-semibold text-stone-900 ring-1 ring-stone-200 transition hover:bg-stone-50 disabled:opacity-50"
      >
        {busy === "google" ? (
          <Loader2 size={18} className="animate-spin text-stone-500" />
        ) : (
          <GoogleLogo />
        )}
        {googleLabel}
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-stone-200" />
        <span className="text-xs text-stone-400">or with email</span>
        <div className="h-px flex-1 bg-stone-200" />
      </div>

      {/* Email + password */}
      <form onSubmit={handleEmailSubmit} className="space-y-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "signup" ? "Create a password (6+ chars)" : "Password"}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-base text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
        />
        <button
          type="submit"
          disabled={busy !== null || !email.trim() || password.length < 6}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-peach-600 disabled:opacity-50"
        >
          {busy === "email" && <Loader2 size={16} className="animate-spin" />}
          {emailLabel}
        </button>
      </form>

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-red-200">
          {error}
        </p>
      )}
    </div>
  );
}

function prettifyError(msg: string): string {
  if (msg.toLowerCase().includes("invalid login credentials")) {
    return "Wrong email or password.";
  }
  if (msg.toLowerCase().includes("already registered")) {
    return "This email is already registered. Try logging in instead.";
  }
  if (msg.toLowerCase().includes("email not confirmed")) {
    return "Please confirm your email first — check your inbox for the link.";
  }
  return msg;
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}
