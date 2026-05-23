"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Home,
  History,
  Settings,
  TrendingUp,
  Sparkles,
  X,
  Bot,
} from "lucide-react";
import { useUser } from "@/lib/hooks";
import { ensurePlanFromAllowlist, clearUser } from "@/lib/storage";
import { REWARD_DAYS_PER_REFERRAL } from "@/lib/referrals";
import { getSession } from "@/lib/auth";
import { Logo } from "@/components/Logo";

export function AppShell({
  children,
  fullBleed = false,
}: {
  children: React.ReactNode;
  /** Skip the default padded content wrapper. Use for full-screen pages like chat. */
  fullBleed?: boolean;
}) {
  const router = useRouter();
  const user = useUser();
  const [referralToast, setReferralToast] = useState<number>(0);
  /**
   * Auth check now considers BOTH a Supabase session and the local
   * profile. During the migration window:
   *   - Authenticated via Supabase but no local profile → onboarding
   *   - Local profile (legacy) but no Supabase session → still allowed
   *   - Neither → /signup
   */
  const [authState, setAuthState] = useState<
    "loading" | "authed" | "needs-onboarding" | "anonymous"
  >("loading");

  useEffect(() => {
    let cancelled = false;
    const newClaims = ensurePlanFromAllowlist();
    if (newClaims > 0) setReferralToast(newClaims);

    async function check() {
      const session = await getSession().catch(() => null);
      if (cancelled) return;

      // Detect "wrong user" state: Supabase session is for user A but
      // localStorage still has user B's data (happens when a previous
      // user signed out without clearing storage, then a new user signed
      // in). Self-heal by wiping localStorage and reloading — the next
      // load reads only Supabase auth as the source of truth.
      const sessionEmail = (session as { user?: { email?: string } } | null)
        ?.user?.email?.toLowerCase();
      const localEmail = user?.email?.toLowerCase();
      if (sessionEmail && localEmail && sessionEmail !== localEmail) {
        console.warn(
          "[AppShell] user mismatch — clearing localStorage and reloading",
          { sessionEmail, localEmail },
        );
        clearUser();
        if (typeof window !== "undefined") window.location.reload();
        return;
      }

      // User is considered onboarded once they have at least one baby
      // profile with a birthdate set. With multi-profile support, that's
      // the first entry in babies[].
      // A profile is onboarded if it has a birthdate (baby mode) OR
      // pregnancy info (dueDate / lastMenstrualPeriod).
      const firstBaby = user?.babies?.[0];
      const hasLocalProfile = Boolean(
        firstBaby?.birthdate ||
          firstBaby?.dueDate ||
          firstBaby?.lastMenstrualPeriod,
      );
      const hasSupabaseSession = Boolean(session);

      if (hasLocalProfile) {
        setAuthState("authed");
      } else if (hasSupabaseSession) {
        setAuthState("needs-onboarding");
      } else {
        // Wait one tick before redirecting — useUser may still be hydrating.
        setTimeout(() => {
          if (!cancelled) setAuthState("anonymous");
        }, 80);
      }
    }
    check();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (authState === "anonymous") router.replace("/signup");
    if (authState === "needs-onboarding") router.replace("/onboarding");
  }, [authState, router]);

  if (authState !== "authed" || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50">
        <div className="text-stone-500">Loading...</div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-cream-50 md:pb-0 ${fullBleed ? "" : "pb-20"}`}>
      {/* Desktop top nav */}
      <header className="hidden border-b border-stone-200 bg-white md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/dashboard" className="flex items-center gap-2">
            <Logo size={36} priority />
            <span className="font-display text-lg font-semibold">Nibble</span>
          </Link>
          <nav className="flex items-center gap-1">
            <DesktopNavLink href="/dashboard" label="Today" icon={<Home size={18} />} />
            <DesktopNavLink href="/growth" label="Growth" icon={<TrendingUp size={18} />} />
            <DesktopNavLink href="/ai" label="AI" icon={<Bot size={18} />} />
            <DesktopNavLink href="/history" label="History" icon={<History size={18} />} />
            <DesktopNavLink href="/settings" label="Settings" icon={<Settings size={18} />} />
          </nav>
        </div>
      </header>

      {/* Mobile top header */}
      <header className="flex items-center justify-between border-b border-stone-200 bg-white px-5 py-4 md:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Logo size={36} priority />
          <span className="font-display text-lg font-semibold">Nibble</span>
        </Link>
        <Link
          href="/settings"
          className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
        >
          <Settings size={20} />
        </Link>
      </header>

      {fullBleed ? (
        children
      ) : (
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 md:py-10">
          {children}
        </div>
      )}

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-stone-200 bg-white/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          <BottomTab href="/dashboard" label="Today" icon={<Home size={20} />} />
          <BottomTab href="/growth" label="Growth" icon={<TrendingUp size={20} />} />
          <BottomTab href="/ai" label="AI" icon={<Bot size={20} />} />
          <BottomTab href="/history" label="History" icon={<History size={20} />} />
          <BottomTab href="/settings" label="More" icon={<Settings size={20} />} />
        </div>
      </nav>

      {/* Referral reward toast */}
      {referralToast > 0 && (
        <div className="fixed bottom-24 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-slide-up rounded-2xl bg-gradient-to-br from-mint-300 to-mint-400 p-4 shadow-2xl md:bottom-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-white/30 text-white">
              <Sparkles size={20} />
            </div>
            <div className="min-w-0 flex-1 text-white">
              <p className="font-display text-base font-semibold">
                🎉 {referralToast === 1 ? "1 referral" : `${referralToast} referrals`} claimed!
              </p>
              <p className="mt-0.5 text-sm opacity-90">
                Added {referralToast * REWARD_DAYS_PER_REFERRAL} days of Pro to your account.
              </p>
            </div>
            <button
              onClick={() => setReferralToast(0)}
              className="flex-shrink-0 rounded-full p-1 text-white/70 hover:bg-white/20 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function DesktopNavLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
        active
          ? "bg-peach-100 text-peach-600"
          : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function BottomTab({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-1 px-2 py-2.5 text-xs font-medium transition ${
        active ? "text-peach-600" : "text-stone-500"
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
