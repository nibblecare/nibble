"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Heart } from "lucide-react";
import { AuthButtons } from "@/components/AuthButtons";

/**
 * Login entry point.
 *
 * All sign-in now flows through Supabase Auth (Google OAuth or magic link).
 * After authentication, /auth/callback redirects the user to /dashboard if
 * they've completed onboarding, otherwise to /onboarding.
 */
export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <LoginInner />
    </Suspense>
  );
}

function LoadingShell() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream-50">
      <div className="text-stone-500">Loading...</div>
    </main>
  );
}

function LoginInner() {
  const searchParams = useSearchParams();
  const callbackError = searchParams.get("error");

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-12">
      <div className="mx-auto max-w-md">
        <Link
          href="/"
          className="mb-8 flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900"
        >
          ← Back to home
        </Link>

        {callbackError && (
          <div className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
            Sign-in failed: {callbackError}
          </div>
        )}

        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-stone-100">
          <div className="mb-6 flex items-center justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white shadow-md">
              <Heart size={26} fill="currentColor" />
            </div>
          </div>
          <h1 className="text-center font-display text-2xl font-semibold text-stone-900">
            Welcome back
          </h1>
          <p className="mt-1 text-center text-sm text-stone-500">
            Log in to continue tracking
          </p>

          <div className="mt-8">
            <AuthButtons mode="signin" redirectTo="/dashboard" />
          </div>

          <p className="mt-6 text-center text-sm text-stone-500">
            New to Nibble?{" "}
            <Link href="/signup" className="font-medium text-peach-600">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
