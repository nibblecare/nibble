"use client";

import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Baby, Heart, Save, Sparkles } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import { DietaryRestrictionEditor } from "@/components/settings/DietaryRestrictionEditor";
import { useBabies } from "@/lib/hooks";
import {
  updateBabyProfile,
  transitionPregnancyToBaby,
} from "@/lib/storage";
import { hasPregnancyData, type BabyProfile } from "@/lib/types";
import { formatBabyAge, formatGestationalAge } from "@/lib/utils";

/**
 * /settings/baby/[id] — Edit a specific profile.
 *
 * Branches on profile type:
 *   - Born baby (is_pregnancy=false): edits name / birthdate / sex / allergies
 *   - Pregnancy (is_pregnancy=true): edits name / due date or LMP, with a
 *     prominent "Baby has arrived" CTA that flips the profile to a born
 *     baby (preserving all FK-linked food/growth entries).
 *
 * Renders nothing if the id doesn't match any of the user's profiles.
 */
export default function EditProfilePage() {
  return (
    <SettingsSubPage
      title="Edit profile"
      subtitle="Update profile details"
    >
      <EditFormRouter />
    </SettingsSubPage>
  );
}

function EditFormRouter() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const babies = useBabies();
  const profile = babies.find((b) => b.id === id) ?? null;

  if (!profile) {
    return (
      <p className="text-sm text-stone-500">
        Profile not found.{" "}
        <a href="/settings/baby" className="text-peach-600 underline">
          Back to profiles
        </a>
      </p>
    );
  }

  return hasPregnancyData(profile) ? (
    <PregnancyEditForm profile={profile} />
  ) : (
    <BabyEditForm profile={profile} />
  );
}

// ============================================================
// Born baby — existing edit form
// ============================================================

function BabyEditForm({ profile }: { profile: BabyProfile }) {
  const router = useRouter();

  const [name, setName] = useState(profile.name);
  const [birthdate, setBirthdate] = useState(profile.birthdate);
  const [sex, setSex] = useState<"male" | "female" | "unspecified">(profile.sex);
  const [allergies, setAllergies] = useState<string[]>(profile.allergies);
  const [diet, setDiet] = useState<string[]>(profile.dietaryRestrictions);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  function save() {
    setSaving(true);
    updateBabyProfile({
      ...profile,
      name: name.trim(),
      birthdate,
      sex,
      allergies,
      dietaryRestrictions: diet,
    });
    setSaved(true);
    setSaving(false);
    setTimeout(() => router.push("/settings/baby"), 700);
  }

  const ageLabel = birthdate ? formatBabyAge(birthdate) : "";
  const canSave = name.trim() && birthdate && !saving;

  return (
    <>
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emma"
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Birthday</span>
          <input
            type="date"
            value={birthdate}
            onChange={(e) => setBirthdate(e.target.value)}
            max={new Date().toISOString().split("T")[0]}
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
          {ageLabel && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-mint-500">
              <Baby size={12} /> Current age: {ageLabel}
            </p>
          )}
        </label>

        <div className="mt-4">
          <span className="mb-2 block text-sm font-medium text-stone-700">Sex</span>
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
                {s === "unspecified" ? "Skip" : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">Allergies</h2>
        <p className="mb-4 text-sm text-stone-500">
          We&apos;ll warn you about foods that contain these.
        </p>
        <AllergyEditor selected={allergies} onChange={setAllergies} />
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">Dietary restrictions</h2>
        <p className="mb-4 text-sm text-stone-500">
          Optional — used for meal suggestions and food filtering.
        </p>
        <DietaryRestrictionEditor selected={diet} onChange={setDiet} />
      </section>

      <div className="sticky bottom-20 z-10 md:bottom-4">
        <button
          onClick={save}
          disabled={!canSave}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 py-3.5 font-semibold text-white shadow-lg transition hover:bg-peach-600 disabled:opacity-50"
        >
          {saved ? "Saved!" : saving ? "Saving..." : (
            <>
              <Save size={16} /> Save changes
            </>
          )}
        </button>
      </div>
    </>
  );
}

// ============================================================
// Pregnancy — edit + "Baby has arrived" CTA
// ============================================================

function PregnancyEditForm({ profile }: { profile: BabyProfile }) {
  const router = useRouter();
  const [name, setName] = useState(profile.name);
  const [dueDate, setDueDate] = useState(profile.dueDate ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [arrivedOpen, setArrivedOpen] = useState(false);

  const gestLabel = formatGestationalAge({
    dueDate: profile.dueDate,
    lmp: profile.lastMenstrualPeriod,
  });

  function save() {
    setSaving(true);
    updateBabyProfile({
      ...profile,
      name: name.trim(),
      dueDate: dueDate || undefined,
    });
    setSaved(true);
    setSaving(false);
    setTimeout(() => router.push("/settings/baby"), 700);
  }

  return (
    <>
      <section className="rounded-3xl bg-gradient-to-br from-lilac-100 via-cream-50 to-mint-100 p-5 ring-1 ring-lilac-200">
        <div className="flex items-center gap-2 text-sm font-semibold text-lilac-500">
          <Heart size={16} /> Pregnancy profile
        </div>
        <p className="mt-1 text-xs text-stone-600">{gestLabel}</p>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name (You can change later)"
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Expected due date
          </span>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200"
          />
          {profile.lastMenstrualPeriod && (
            <p className="mt-1 text-xs text-stone-500">
              Or based on LMP: {profile.lastMenstrualPeriod}
            </p>
          )}
        </label>
      </section>

      {/* Baby has arrived CTA — the main reason to be on this page */}
      <section className="rounded-3xl bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-6 text-center shadow-sm ring-1 ring-peach-200">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white">
          <Sparkles size={22} />
        </div>
        <h2 className="font-display text-xl font-semibold text-stone-900">
          Has your baby arrived?
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          Convert this profile to a born baby. All meals and notes you&apos;ve
          logged stay attached — nothing is lost.
        </p>
        <button
          onClick={() => setArrivedOpen(true)}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-peach-500 px-6 py-2.5 font-semibold text-white shadow-md transition hover:bg-peach-600"
        >
          <Baby size={16} />
          Baby has arrived
        </button>
      </section>

      <div className="sticky bottom-20 z-10 md:bottom-4">
        <button
          onClick={save}
          disabled={!name.trim() || !dueDate || saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-lilac-300 py-3.5 font-semibold text-white shadow-lg transition hover:bg-lilac-400 disabled:opacity-50"
        >
          {saved ? "Saved!" : saving ? "Saving..." : (
            <>
              <Save size={16} /> Save changes
            </>
          )}
        </button>
      </div>

      {arrivedOpen && (
        <BabyArrivedModal
          profile={profile}
          onClose={() => setArrivedOpen(false)}
        />
      )}
    </>
  );
}

// ============================================================
// "Baby has arrived" modal
// ============================================================

function BabyArrivedModal({
  profile,
  onClose,
}: {
  profile: BabyProfile;
  onClose: () => void;
}) {
  const router = useRouter();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [birthdate, setBirthdate] = useState(todayStr);
  const [sex, setSex] = useState<"male" | "female" | "unspecified">("unspecified");
  const [weightStr, setWeightStr] = useState("");
  const [lengthStr, setLengthStr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!birthdate) {
      setError("Birth date is required.");
      return;
    }
    if (Date.parse(birthdate) > Date.now()) {
      setError("Birth date can't be in the future.");
      return;
    }
    setError(null);
    setSubmitting(true);

    const birthWeightKg = weightStr ? parseFloat(weightStr) : undefined;
    const birthLengthCm = lengthStr ? parseFloat(lengthStr) : undefined;

    // 1. Server-side (authoritative — updates Supabase + co-parent view).
    try {
      const res = await fetch("/api/profiles/transition-to-baby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          birthdate,
          sex,
          birthWeightKg,
          birthLengthCm,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.warn(
          "[baby-arrived] server transition failed, continuing locally",
          res.status,
          data,
        );
      }
    } catch (e) {
      console.warn("[baby-arrived] network error, continuing locally", e);
    }

    // 2. Mirror locally — same row id, preserves food/growth FKs in localStorage.
    transitionPregnancyToBaby(profile.id, {
      birthdate,
      sex,
      birthWeightKg,
      birthLengthCm,
    });

    setSubmitting(false);
    onClose();
    router.push("/dashboard");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-slide-up overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-500 text-white shadow-md">
            <Baby size={26} />
          </div>
          <h2 className="font-display text-2xl font-semibold text-stone-900">
            Congratulations 🎉
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Tell us a bit about the new arrival.
          </p>
        </div>

        <div className="space-y-4 p-6">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-stone-700">
              Birth date
            </span>
            <input
              type="date"
              value={birthdate}
              onChange={(e) => setBirthdate(e.target.value)}
              max={todayStr}
              className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
          </label>

          <div>
            <span className="mb-2 block text-sm font-medium text-stone-700">Sex</span>
            <div className="grid grid-cols-3 gap-2">
              {(["male", "female", "unspecified"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSex(s)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-medium transition ${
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

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-stone-700">
                Birth weight (kg)
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                max="10"
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                placeholder="e.g. 3.4"
                className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-stone-700">
                Birth length (cm)
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                max="80"
                value={lengthStr}
                onChange={(e) => setLengthStr(e.target.value)}
                placeholder="e.g. 50"
                className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
              />
            </label>
          </div>
          <p className="text-xs text-stone-500">
            Weight and length are optional — add them now or later from the
            Growth tab.
          </p>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              disabled={submitting}
              className="flex-1 rounded-full bg-stone-100 py-3 font-semibold text-stone-700 transition hover:bg-stone-200 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={confirm}
              disabled={submitting}
              className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
            >
              {submitting ? "Saving…" : "Confirm"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
