"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Baby, Heart, Save, Lock, Sparkles } from "lucide-react";
import Link from "next/link";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import { Paywall } from "@/components/Paywall";
import { useUser, useBabies } from "@/lib/hooks";
import { addBabyProfile } from "@/lib/storage";
import { canAddProfile, PROFILE_LIMITS, type PlanType } from "@/lib/types";
import { formatBabyAge, formatGestationalAge } from "@/lib/utils";
import { supabase } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/auth";
import { track } from "@/lib/analytics";

type Mode = "baby" | "pregnancy";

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
      subtitle="Track another baby or a pregnancy"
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

  const [mode, setMode] = useState<Mode>("baby");
  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [dueDate, setDueDate] = useState("");
  // Pregnancy can be entered via due date (default) or last menstrual
  // period (LMP). LMP is for very-early pregnancy users who haven't had
  // their first OB visit yet and don't know an EDD.
  const [pregInput, setPregInput] = useState<"edd" | "lmp">("edd");
  const [lmp, setLmp] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "unspecified">(
    "unspecified",
  );
  const [allergies, setAllergies] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPregnancy = mode === "pregnancy";

  if (!user) return null;

  const tier = user.planType as PlanType;
  const profileCount = babies.length;
  const allowed = canAddProfile(tier, profileCount);
  const cap = PROFILE_LIMITS[tier];
  const capLabel = cap === Infinity ? "Unlimited" : String(cap);

  async function save() {
    // Different fields are required per mode.
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (isPregnancy) {
      if (pregInput === "edd" && !dueDate) {
        setError("Expected due date is required.");
        return;
      }
      if (pregInput === "lmp" && !lmp) {
        setError("Last menstrual period is required.");
        return;
      }
    }
    if (!isPregnancy && !birthdate) {
      setError("Birthday is required.");
      return;
    }
    setError(null);
    setSaving(true);

    // Pregnancy mode sends EITHER dueDate or lastMenstrualPeriod (not both)
    // — server/storage tolerate whichever is supplied; gestationalWeeks()
    // prefers LMP if it's present (more accurate when known).
    const payload = isPregnancy
      ? {
          name: name.trim(),
          isPregnancy: true as const,
          ...(pregInput === "edd" ? { dueDate } : { lastMenstrualPeriod: lmp }),
          birthdate: "",
          sex: "unspecified" as const,
          allergies: [] as string[],
        }
      : {
          name: name.trim(),
          isPregnancy: false as const,
          birthdate,
          sex,
          allergies,
        };

    // 1. Server-side tier-cap check (authoritative for the cap only).
    try {
      const res = await fetch("/api/profiles/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data?.error === "tier_cap_reached") {
          setSaving(false);
          setPaywallOpen(true);
          return;
        }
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
      birthdate: payload.birthdate,
      sex: payload.sex,
      allergies: payload.allergies,
      dietaryRestrictions: [],
      ...(isPregnancy
        ? {
            isPregnancy: true,
            ...(pregInput === "edd"
              ? { dueDate }
              : { lastMenstrualPeriod: lmp }),
          }
        : {}),
    });

    track("profile_added", {
      mode: isPregnancy ? "pregnancy" : "baby",
      tier,
      profile_count_after: profileCount + 1,
      ...(isPregnancy ? { pregnancy_input: pregInput } : {}),
    });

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
              ? "Upgrade to Plus to track up to 4 profiles — perfect for a pregnancy alongside an existing baby."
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
  const gestLabel =
    pregInput === "edd" && dueDate
      ? formatGestationalAge({ dueDate })
      : pregInput === "lmp" && lmp
        ? formatGestationalAge({ lmp })
        : "";
  const canSave = isPregnancy
    ? Boolean(name.trim() && (pregInput === "edd" ? dueDate : lmp)) && !saving
    : Boolean(name.trim() && birthdate) && !saving;

  return (
    <>
      {/* Mode toggle — Baby vs Pregnancy */}
      <section className="rounded-3xl bg-white p-2 shadow-sm ring-1 ring-stone-100">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setMode("baby")}
            className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
              mode === "baby"
                ? "bg-peach-100 text-peach-700 ring-1 ring-peach-300"
                : "text-stone-600 hover:bg-stone-50"
            }`}
            aria-pressed={mode === "baby"}
          >
            <Baby size={16} />
            Baby
          </button>
          <button
            type="button"
            onClick={() => setMode("pregnancy")}
            className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
              mode === "pregnancy"
                ? "bg-lilac-100 text-lilac-500 ring-1 ring-lilac-300"
                : "text-stone-600 hover:bg-stone-50"
            }`}
            aria-pressed={mode === "pregnancy"}
          >
            <Heart size={16} />
            Pregnancy
          </button>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Name
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isPregnancy ? "Name (You can change later)" : "e.g. Liam"}
            autoFocus
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
        </label>

        {isPregnancy ? (
          // Pregnancy mode: EDD by default, LMP as fallback.
          <div className="mt-4">
            {pregInput === "edd" ? (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-stone-700">
                  Expected due date
                </span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  max={(() => {
                    const d = new Date();
                    d.setMonth(d.getMonth() + 10);
                    return d.toISOString().split("T")[0];
                  })()}
                  className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
                />
                {gestLabel && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-lilac-500">
                    <Heart size={12} /> {gestLabel}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPregInput("lmp");
                    setDueDate("");
                  }}
                  className="mt-2 text-xs font-medium text-lilac-500 hover:text-lilac-600 hover:underline"
                >
                  Don&apos;t know your due date yet? Use last menstrual period →
                </button>
              </label>
            ) : (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-stone-700">
                  First day of last menstrual period (LMP)
                </span>
                <input
                  type="date"
                  value={lmp}
                  onChange={(e) => setLmp(e.target.value)}
                  max={new Date().toISOString().split("T")[0]}
                  min={(() => {
                    const d = new Date();
                    d.setMonth(d.getMonth() - 10);
                    return d.toISOString().split("T")[0];
                  })()}
                  className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
                />
                {gestLabel && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-lilac-500">
                    <Heart size={12} /> {gestLabel} · est. due{" "}
                    {lmp
                      ? (() => {
                          const d = new Date(lmp);
                          d.setDate(d.getDate() + 280);
                          return d.toISOString().slice(0, 10);
                        })()
                      : "—"}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPregInput("edd");
                    setLmp("");
                  }}
                  className="mt-2 text-xs font-medium text-lilac-500 hover:text-lilac-600 hover:underline"
                >
                  ← Use expected due date instead
                </button>
              </label>
            )}
          </div>
        ) : (
          // Baby mode: birthday + sex.
          <>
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
          </>
        )}
      </section>

      {/* Allergies — only shown in Baby mode. Pregnancy nutrition logic
          considers the mother's diet, not the baby's allergies; we'll add
          a separate pregnancy dietary-restriction surface later. */}
      {!isPregnancy && (
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">
            Allergies
          </h2>
          <p className="mb-4 text-sm text-stone-500">
            Optional — we'll warn you when logging foods that contain these.
          </p>
          <AllergyEditor selected={allergies} onChange={setAllergies} />
        </section>
      )}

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
