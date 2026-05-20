"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Plus, Baby, Trash2, Search, Heart } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NutrientRing } from "@/components/NutrientRing";
import { NutrientBar } from "@/components/NutrientBar";
import { PhotoInput, type PhotoInputHandle } from "@/components/PhotoPicker";
import { SearchSheet } from "@/components/SearchSheet";
import { DailySummaryBanner } from "@/components/DailySummaryBanner";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";
import { useUser, useActiveBaby, useTodaysFoods } from "@/lib/hooks";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
} from "@/lib/nutrients/guidelines";
import {
  getGuidelinesForPregnancy,
  PREGNANCY_PROBLEM_NUTRIENTS,
  PREGNANCY_NOTES,
  trimesterFromWeeks,
} from "@/lib/nutrients/pregnancy-guidelines";
import {
  ageInMonths,
  formatBabyAge,
  formatTime,
  formatGestationalAge,
  gestationalWeeks,
} from "@/lib/utils";
import { hasPregnancyData } from "@/lib/types";
import { deleteFood } from "@/lib/storage";

export default function DashboardPage() {
  return (
    <AppShell>
      <DashboardContent />
    </AppShell>
  );
}

function DashboardContent() {
  const router = useRouter();
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useTodaysFoods();
  const [searchOpen, setSearchOpen] = useState(false);
  const snapInputRef = useRef<PhotoInputHandle>(null);

  // One-shot splash after a "Baby has arrived" transition. The transition
  // helper sets nibble:birth-celebrated:<id> to "0"; we flip to "1" once
  // shown so it never reappears on subsequent dashboard mounts.
  const [showBirthSplash, setShowBirthSplash] = useState(false);
  useEffect(() => {
    if (!baby || typeof window === "undefined") return;
    const key = `nibble:birth-celebrated:${baby.id}`;
    if (localStorage.getItem(key) === "0") {
      setShowBirthSplash(true);
      localStorage.setItem(key, "1");
    }
  }, [baby?.id]);

  function handleSnapPhoto(dataUrl: string) {
    if (typeof window === "undefined") return;
    sessionStorage.setItem("nibble:pending-snap-photo", dataUrl);
    router.push("/log/snap");
  }


  if (!user || !baby) return null;
  const pregnancy = hasPregnancyData(baby);
  // Pregnancy profiles use WHO/IOM trimester-specific targets; baby
  // profiles use the existing age-band WHO targets.
  const months = pregnancy ? 0 : ageInMonths(baby.birthdate);
  const weeks = pregnancy
    ? gestationalWeeks({
        dueDate: baby.dueDate,
        lmp: baby.lastMenstrualPeriod,
      })
    : 0;
  const trimester = pregnancy ? trimesterFromWeeks(weeks) : 1;
  const goals = pregnancy
    ? getGuidelinesForPregnancy(weeks, user.customGoals)
    : getGuidelinesForAge(months, user.customGoals);
  const totals = foods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-stone-500">{today}</p>
          <h1 className="font-display text-2xl font-semibold text-stone-900 sm:text-3xl">
            {baby.name}'s day
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
            {pregnancy ? (
              <>
                <Heart size={14} className="text-lilac-400" />
                {formatGestationalAge({
                  dueDate: baby.dueDate,
                  lmp: baby.lastMenstrualPeriod,
                })}
              </>
            ) : (
              <>
                <Baby size={14} /> {formatBabyAge(baby.birthdate)}
              </>
            )}
          </p>
        </div>
        <div className="flex-shrink-0">
          <ProfileSwitcher />
        </div>
      </div>

      {pregnancy && (
        <div className="rounded-2xl bg-gradient-to-r from-lilac-100 via-cream-50 to-mint-100 p-4 text-sm text-stone-700 ring-1 ring-lilac-200">
          <p className="flex items-center gap-1.5 font-semibold text-lilac-500">
            <Heart size={14} />
            Trimester {trimester} · {goals.calories} kcal/day target
          </p>
          <p className="mt-1 text-xs text-stone-600">
            {PREGNANCY_NOTES[trimester]}
          </p>
        </div>
      )}

      {/* AI daily summary (Pro) */}
      <DailySummaryBanner />

      {/* Quick log: search bar + scan buttons */}
      <div className="space-y-2">
        {/* Search — opens full-screen sheet */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-stone-100 transition active:bg-stone-50"
        >
          <Search size={20} className="text-stone-400" />
          <span className="text-stone-500">
            Search foods or describe a meal…
          </span>
        </button>

        {/* Snap & Scan — full width */}
        <button
          type="button"
          onClick={() => snapInputRef.current?.open()}
          className="flex w-full flex-col items-center justify-center gap-1 rounded-2xl bg-mint-100 p-4 font-semibold text-mint-500 transition active:bg-mint-200"
        >
          <span className="flex items-center gap-2">
            <Camera size={20} />
            Snap & Scan
          </span>
          <span className="text-[11px] font-normal text-mint-500/80">
            Snap the nutrition label & ingredients
          </span>
        </button>

        {/* Hidden native file input — opened by the button above */}
        <PhotoInput ref={snapInputRef} onPhoto={handleSnapPhoto} />
      </div>

      {/* Calorie + Macros Card */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <div className="mb-1 text-xs font-medium uppercase tracking-wide text-stone-500">
          Today's totals
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-4xl font-bold text-stone-900">
            {Math.round(totals.calories)}
          </span>
          <span className="text-stone-500">
            / {goals.calories} kcal
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
          <div
            className="h-full rounded-full bg-peach-400 transition-all duration-500"
            style={{
              width: `${Math.min(100, (totals.calories / goals.calories) * 100)}%`,
            }}
          />
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <NutrientRing
            label="Protein"
            current={totals.protein}
            goal={goals.protein}
            unit="g"
            color="#FF8F3E"
          />
          <NutrientRing
            label="Carbs"
            current={totals.carbs}
            goal={goals.carbs}
            unit="g"
            color="#66BB6A"
          />
          <NutrientRing
            label="Fat"
            current={totals.fat}
            goal={goals.fat}
            unit="g"
            color="#29B6F6"
          />
        </div>
      </section>

      {/* WHO priority nutrients (different list during pregnancy) */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-stone-900">
            {pregnancy ? "Pregnancy priority nutrients" : "WHO priority nutrients"}
          </h2>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
              pregnancy
                ? "bg-lilac-100 text-lilac-500"
                : "bg-mint-100 text-mint-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                pregnancy ? "bg-lilac-400" : "bg-mint-400"
              }`}
            />
            {pregnancy ? "WHO/IOM-aligned" : "WHO-aligned"}
          </span>
        </div>
        <p className="-mt-2 mb-4 text-xs text-stone-500">
          {pregnancy
            ? "Most-monitored during pregnancy — deficiencies have measurable fetal-development consequences."
            : "Hardest to get from breast milk alone — worth tracking daily."}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {((pregnancy
            ? PREGNANCY_PROBLEM_NUTRIENTS
            : (["iron", "zinc", "calcium", "vitaminA", "vitaminB6", "riboflavin", "folate"] as const)
          ) as readonly (keyof typeof NUTRIENT_LABELS)[]).map((key) => (
            <NutrientBar
              key={key}
              label={NUTRIENT_LABELS[key]}
              current={totals[key]}
              goal={goals[key]}
              unit={NUTRIENT_UNITS[key]}
            />
          ))}
        </div>
      </section>

      {/* Other tracked nutrients */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-4 font-display text-lg font-semibold text-stone-900">
          Other vitamins, fiber & water
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(pregnancy
            ? (["riboflavin", "vitaminA", "vitaminC", "fiber", "water"] as const)
            : (["vitaminC", "vitaminD", "vitaminB12", "fiber", "water"] as const)
          ).map((key) => (
            <NutrientBar
              key={key}
              label={NUTRIENT_LABELS[key]}
              current={totals[key]}
              goal={goals[key]}
              unit={NUTRIENT_UNITS[key]}
            />
          ))}
        </div>
      </section>

      {/* Today's foods */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Today's meals
          </h2>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="text-sm font-medium text-peach-600 hover:text-peach-700"
          >
            + Add
          </button>
        </div>
        {foods.length === 0 ? (
          <div className="rounded-2xl bg-cream-100 p-8 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-peach-100 text-peach-600">
              <Plus size={20} />
            </div>
            <p className="font-medium text-stone-700">No meals logged yet</p>
            <p className="mt-1 text-sm text-stone-500">
              Add your first meal to start tracking.
            </p>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="mt-4 inline-block rounded-full bg-peach-500 px-5 py-2 text-sm font-medium text-white"
            >
              Log a meal
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {foods
              .slice()
              .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))
              .map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between rounded-2xl bg-cream-50 p-4 ring-1 ring-stone-100"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium text-stone-900">
                        {f.name}
                      </p>
                      <span className="flex-shrink-0 rounded-full bg-peach-100 px-2 py-0.5 text-xs font-medium text-peach-600">
                        {formatTime(f.loggedAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {f.portionLabel} • {Math.round(f.nutrition.calories)} kcal •{" "}
                      {f.nutrition.protein.toFixed(1)}g protein
                    </p>
                  </div>
                  <button
                    onClick={() => deleteFood(f.id)}
                    className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-red-500"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Medical disclaimer footer */}
      <p className="px-2 text-center text-xs text-stone-400">
        Nibble is for tracking only. Always consult your pediatrician for
        medical advice.
      </p>

      <SearchSheet open={searchOpen} onClose={() => setSearchOpen(false)} />

      {showBirthSplash && baby && (
        <BirthSplash
          name={baby.name}
          onClose={() => setShowBirthSplash(false)}
        />
      )}
    </div>
  );
}

function BirthSplash({
  name,
  onClose,
}: {
  name: string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-slide-up overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <div className="bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 p-8 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-peach-500 text-white shadow-lg">
            <Baby size={30} />
          </div>
          <h2 className="font-display text-2xl font-semibold text-stone-900">
            Welcome, {name || "baby"}! 🎉
          </h2>
          <p className="mt-2 text-sm text-stone-700">
            Nibble will now track {name || "baby"}&apos;s nutrition. All your
            pregnancy logs are preserved under the History tab.
          </p>
        </div>
        <div className="p-6">
          <ul className="space-y-2 text-sm text-stone-700">
            <li className="flex items-start gap-2">
              <span className="mt-0.5 text-peach-500">•</span>
              The first 6 months are exclusive breastfeeding or formula — we
              won&apos;t suggest solids before then.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 text-peach-500">•</span>
              Around 6 months, Nibble will start suggesting first foods based
              on WHO guidance.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 text-peach-500">•</span>
              Add growth measurements from the Growth tab as you go.
            </li>
          </ul>
          <button
            onClick={onClose}
            className="mt-6 w-full rounded-full bg-peach-500 py-3.5 font-semibold text-white shadow-md transition hover:bg-peach-600"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

