"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Baby, Save, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import { Paywall } from "@/components/Paywall";
import { useUser, useBabies } from "@/lib/hooks";
import { addBabyProfile } from "@/lib/storage";
import { canAddProfile, PROFILE_LIMITS, type PlanType } from "@/lib/types";
import { formatBabyAge } from "@/lib/utils";
import { supabase } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/auth";

/**
 * /settings/baby/new — Add another profile.
 *
 * Gated by tier: free=1 (blocked from this page entirely), plus=4, pro=∞.
 * The flow:
 *  1. Server endpoint /api/profiles/add does the authoritative tier check
 *     against Supabase (so a malicious free user can't bypass via direct
 *     localStorage manipulation).
 *  2. On success, the server inserts the row and the client mirrors into
 *     localStorage via addBabyProfile() so the UI updates immediately.
 *  3. The new profile becomes the active one (setActiveBabyId is called
 *     inside addBabyProfile) and we route the user back to the dashboard.
 */
export default function AddProfilePage() {
  return (
    <SettingsSubPage
      title="Add a profile"
      subtitle="Track another baby, twins, or a pregnancy"
    >
      <AddProfileForm />
    </SettingsSubPage>
  );
}

function AddProfileForm() {
  const router = useRouter();
  const user = useUser();
  const babies = useBabies();
  const [paywallOpen, setPaywallOpen] = useState(false);

  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "unspecified">(
    "unspecified",
  );
  const [allergies, setAllergies] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const tier = user.planType as PlanType;
  const profileCount = babies.length;
  const allowed = canAddProfile(tier, profileCount);
  const cap = PROFILE_LIMITS[tier];
  const capLabel = cap === Infinity ? "Unlimited" : String(cap);

  async function save() {
    if (!name.trim() || !birthdate) {
      setError("Name and birthdate are required.");
      return;
    }
    setError(null);
    setSaving(true);

    // 1. Server-side tier-cap check (authoritative for the cap; not for
    //    other errors — those fall through to a local-only save so a
    //    transient backend issue never blocks adding a profile).
    try {
      const res = await fetch("/api/profiles/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          birthdate,
          sex,
          allergies,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        // Hard block: tier cap is the only error we trust the server on.
        if (data?.error === "tier_cap_reached") {
          setSaving(false);
          setPaywallOpen(true);
          return;
        }
        // For everything else (401 unauthed, 500 server error, 400 bad
        // input, network failure) log it and fall through to local save.
        // Local-only mode is a valid path — users without a Supabase
        // session can still use the app from a single device.
        console.warn(
          "[add-profile] server save failed, falling back to local",
          res.status,
          data,
        );
      }
    } catch (e) {
      console.warn("[add-profile] network error, falling back to local", e);
    }

    // 2. Mirror to localStorage. This also sets the new profile as active.
    addBabyProfile({
      name: name.trim(),
      birthdate,
      sex,
      allergies,
      dietaryRestrictions: [],
    });

    // 3. Best-effort sync to Supabase if signed in (so co-parent sees it).
    if (supabase) {
      try {
        const supaUser = await getCurrentUser();
        if (supaUser) {
          await supabase.from("babies").insert({
            user_id: supaUser.id,
            name: name.trim(),
            birthdate,
            sex,
            allergies,
            dietary_restrictions: [],
          });
        }
      } catch (e) {
        console.warn("[add-profile] supabase insert failed", e);
      }
    }

    setSaving(false);
    router.push("/dashboard");
  }

  // === Tier-blocked state (shouldn't normally land here — ProfileSwitcher
  // gates the entry — but defend against direct URL access). ===
  if (!allowed) {
    const upsell: PlanType = tier === "free" ? "plus" : "pro";
    return (
      <>
        <section className="rounded-3xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-8 text-center shadow-sm ring-1 ring-peach-200">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white">
            <Lock size={22} />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">
            You've used all {capLabel} {tier === "free" ? "Free" : "Plus"} profiles
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            {tier === "free"
              ? "Upgrade to Plus to track up to 4 profiles — perfect for twins or a pregnancy alongside an existing baby."
              : "Upgrade to Pro to remove the cap and track unlimited profiles."}
          </p>
          <button
            onClick={() => setPaywallOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-peach-500 px-6 py-2.5 font-semibold text-white shadow-md transition hover:bg-peach-600"
          >
            <Sparkles size={14} />
            Upgrade to {upsell === "plus" ? "Plus" : "Pro"}
          </button>
          <div className="mt-4">
            <Link
              href="/dashboard"
              className="text-sm text-stone-500 hover:text-stone-700"
            >
              Back to dashboard
            </Link>
          </div>
        </section>
        <Paywall
          open={paywallOpen}
          onClose={() => setPaywallOpen(false)}
          initialTier={upsell}
          reason="Multi-profile tracking is a paid feature."
        />
      </>
    );
  }

  // === Allowed: render the form. ===
  const ageLabel = birthdate ? formatBabyAge(birthdate) : "";
  const canSave = name.trim() && birthdate && !saving;

  return (
    <>
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Name
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Liam"
            autoFocus
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Birthday
          </span>
          <input
            type="date"
            value={birthdate}
            onChange={(e) => setBirthdate(e.target.value)}
            max={new Date().toISOString().split("T")[0]}
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
          {ageLabel && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-mint-500">
              <Baby size={12} /> {ageLabel}
            </p>
          )}
        </label>

        <div className="mt-4">
          <span className="mb-2 block text-sm font-medium text-stone-700">
            Sex
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(["male", "female", "unspecified"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
                  sex === s
                    ? "bg-peach-100 text-peach-600 ring-2 ring-peach-300"
                    : "bg-cream-50 text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                {s === "unspecified"
                  ? "Skip"
                  : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">
          Allergies
        </h2>
        <p className="mb-4 text-sm text-stone-500">
          Optional — we'll warn you when logging foods that contain these.
        </p>
        <AllergyEditor selected={allergies} onChange={setAllergies} />
      </section>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="sticky bottom-20 z-10 md:bottom-4">
        <button
          onClick={save}
          disabled={!canSave}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 py-3.5 font-semibold text-white shadow-lg transition hover:bg-peach-600 disabled:opacity-50"
        >
          {saving ? (
            "Saving…"
          ) : (
            <>
              <Save size={16} /> Add profile
            </>
          )}
        </button>
        <p className="mt-2 text-center text-xs text-stone-500">
          {profileCount + 1} of {capLabel} profiles after this
        </p>
      </div>

      <Paywall
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        initialTier={tier === "free" ? "plus" : "pro"}
      />
    </>
  );
}
