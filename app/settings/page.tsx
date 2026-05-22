"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Sparkles,
  LogOut,
  Baby,
  Bell,
  Palette,
  Users,
  Shield,
  HelpCircle,
  UserCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Paywall } from "@/components/Paywall";
import { SettingsList } from "@/components/settings/SettingsList";
import { SettingsItem } from "@/components/settings/SettingsItem";
import { useUser, useActiveBaby, useBabies } from "@/lib/hooks";
import { usePreferences, notificationSummary } from "@/lib/preferences";
import { ageInMonths, formatBabyAge } from "@/lib/utils";
import { daysUntilProExpires } from "@/lib/referrals";
import { clearUser } from "@/lib/storage";

const APP_VERSION = "0.1.0";

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}

function SettingsContent() {
  const router = useRouter();
  const user = useUser();
  const baby = useActiveBaby();
  const babies = useBabies();
  const prefs = usePreferences();
  const [paywall, setPaywall] = useState(false);

  if (!user) return null;
  const isPro = user.planType === "pro";
  const proDaysLeft = daysUntilProExpires(user);
  // ageMonths used by feature-availability checks below (kept for future use)
  void (baby ? ageInMonths(baby.birthdate) : 0);

  // Summary chip — adapts to single vs multi-profile.
  const babySummary = !baby
    ? "No profile yet"
    : babies.length === 1
      ? [
          baby.name || "Unnamed",
          baby.birthdate ? formatBabyAge(baby.birthdate) : null,
          baby.allergies.length > 0
            ? `${baby.allergies.length} allerg${baby.allergies.length === 1 ? "y" : "ies"}`
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : `${babies.length} profiles · ${baby.name} active`;

  const prefsSummary = [
    prefs.theme === "auto"
      ? "Auto"
      : prefs.theme.charAt(0).toUpperCase() + prefs.theme.slice(1),
    user.unitSystem === "metric" ? "Metric" : "Imperial",
  ].join(" · ");

  const sharingStats = user.referralStats ?? {
    invitedCount: 0,
    monthsEarned: 0,
  };
  const sharingSummary =
    sharingStats.invitedCount > 0
      ? `${sharingStats.invitedCount} invited · ${sharingStats.monthsEarned}mo earned`
      : "Invite & earn Pro";

  async function signOut() {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("nibble:signed_out", "1");
    }
    // Clear localStorage user data (babies, foods, growth, prefs scoped to
    // the previous user) so the next login doesn't inherit their state.
    clearUser();
    // Clear the Supabase auth cookie + invalidate the session server-side.
    // GET works as a fallback if the form-style POST is blocked anywhere.
    try {
      await fetch("/auth/logout", { method: "POST" });
    } catch {
      // Network failure shouldn't trap the user on settings.
    }
    // Hard navigate so React state is fully reset.
    if (typeof window !== "undefined") {
      window.location.href = "/";
    } else {
      router.push("/");
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-semibold text-stone-900">
        Settings
      </h1>

      {/* Plan hero card */}
      <section
        className={`overflow-hidden rounded-3xl shadow-sm ${
          isPro
            ? "bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 ring-1 ring-peach-200"
            : "bg-white ring-1 ring-stone-100"
        }`}
      >
        <div className="p-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Current plan
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isPro
                  ? "bg-peach-500 text-white"
                  : "bg-stone-200 text-stone-700"
              }`}
            >
              {isPro && <Sparkles size={10} />}
              {isPro ? "PRO" : "FREE"}
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-stone-900">
            {isPro ? "Nibble Pro" : "Nibble Free"}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {isPro
              ? "All Pro features unlocked, including AI meal suggestions and weekly reports."
              : "Basic calorie tracking, food logging, and 5 daily Snap & Scans."}
          </p>
          {isPro && proDaysLeft !== null && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/60 px-3 py-1 text-xs font-medium text-stone-700">
              <Sparkles size={11} /> {proDaysLeft} days remaining — invite
              friends to extend
            </p>
          )}
          {!isPro && (
            <button
              onClick={() => setPaywall(true)}
              className="mt-4 w-full rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600"
            >
              Upgrade to Pro
            </button>
          )}
        </div>
      </section>

      {/* Main settings categories */}
      <SettingsList>
        <SettingsItem
          icon={<Baby size={18} />}
          tint="bg-peach-100 text-peach-600"
          label={babies.length > 1 ? "Profiles" : "Baby profile"}
          value={babySummary}
          href="/settings/baby"
        />
        <SettingsItem
          icon={<Bell size={18} />}
          tint="bg-mint-100 text-mint-500"
          label="Notifications"
          value={notificationSummary(prefs)}
          href="/settings/notifications"
        />
        <SettingsItem
          icon={<Palette size={18} />}
          tint="bg-sky-100 text-sky-500"
          label="App preferences"
          value={prefsSummary}
          href="/settings/preferences"
        />
      </SettingsList>

      <SettingsList>
        <SettingsItem
          icon={<Users size={18} />}
          tint="bg-lilac-100 text-lilac-300"
          label="Sharing & referrals"
          value={sharingSummary}
          href="/settings/sharing"
        />
      </SettingsList>

      <SettingsList>
        <SettingsItem
          icon={<Shield size={18} />}
          tint="bg-mint-100 text-mint-500"
          label="Privacy & data"
          href="/settings/privacy"
        />
        <SettingsItem
          icon={<HelpCircle size={18} />}
          tint="bg-sky-100 text-sky-500"
          label="Help & about"
          value={`v${APP_VERSION}`}
          href="/settings/help"
        />
        <SettingsItem
          icon={<UserCircle size={18} />}
          tint="bg-stone-100 text-stone-700"
          label="Account"
          value={user.email}
          href="/settings/account"
        />
      </SettingsList>

      {/* Quick sign out */}
      <button
        onClick={signOut}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-100 transition hover:bg-stone-50"
      >
        <LogOut size={16} /> Sign out
      </button>

      <p className="px-2 text-center text-xs text-stone-400">
        Nibble is for tracking only. Always consult your pediatrician for
        medical advice.{" "}
        <Link href="/disclaimer" className="underline">
          Medical disclaimer
        </Link>
      </p>

      <Paywall
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="Unlock AI meal suggestions, weekly reports, and feeding-time insights."
      />
    </div>
  );
}
