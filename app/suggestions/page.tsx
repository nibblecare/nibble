"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Sparkles, Lock, RefreshCw, Apple } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Paywall } from "@/components/Paywall";
import { useUser, useActiveBaby, useTodaysFoods } from "@/lib/hooks";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
  NUTRIENT_LABELS,
} from "@/lib/nutrients/guidelines";
import { ageInMonths } from "@/lib/utils";
import { CURATED_FOODS } from "@/lib/curated-foods/data";
import type { NutrientKey } from "@/lib/types";

interface Suggestion {
  food: string;
  reason: string;
  benefit: string;
}

export default function SuggestionsPage() {
  return (
    <AppShell>
      <SuggestionsContent />
    </AppShell>
  );
}

function SuggestionsContent() {
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useTodaysFoods();
  const [paywall, setPaywall] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);

  const isPro = user?.planType === "pro";

  useEffect(() => {
    if (!isPro) {
      setPaywall(true);
      return;
    }
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  function generate() {
    if (!user || !baby) return;
    setLoading(true);
    // In production: POST /api/ai/suggestions → Claude Sonnet 4.6 via AI Gateway
    // Here we compute suggestions locally based on nutrient gaps
    setTimeout(() => {
      const months = ageInMonths(baby.birthdate);
      const goals = getGuidelinesForAge(months, user.customGoals);
      const totals = foods.reduce(
        (acc, f) => addTotals(acc, f.nutrition),
        emptyTotals(),
      );
      const gaps: { key: NutrientKey; deficit: number }[] = [];
      (
        [
          "protein",
          "iron",
          "calcium",
          "fiber",
          "vitaminC",
          "vitaminD",
        ] as const
      ).forEach((k) => {
        const target = goals[k];
        const have = totals[k];
        if (target > 0 && have < target * 0.6) {
          gaps.push({ key: k, deficit: target - have });
        }
      });
      gaps.sort((a, b) => b.deficit / goals[b.key] - a.deficit / goals[a.key]);

      const out: Suggestion[] = [];
      const allergies = new Set(baby.allergies);
      for (const gap of gaps.slice(0, 3)) {
        const candidates = CURATED_FOODS.filter((f) => {
          const per100 = f.nutritionPer100g[gap.key];
          if (per100 <= 0) return false;
          if (f.allergenTags.some((a) => allergies.has(a))) return false;
          if (f.ageAppropriate.min > months) return false;
          return true;
        }).sort(
          (a, b) =>
            b.nutritionPer100g[gap.key] - a.nutritionPer100g[gap.key],
        );
        if (candidates[0]) {
          out.push({
            food: candidates[0].name,
            reason: `Boost ${NUTRIENT_LABELS[gap.key]} — currently below 60% of daily target`,
            benefit: `${candidates[0].name} provides ~${Math.round(
              (candidates[0].nutritionPer100g[gap.key] *
                candidates[0].defaultPortionGrams) /
                100,
            )}${unitFor(gap.key)} of ${NUTRIENT_LABELS[gap.key]} per ${candidates[0].defaultPortionLabel}`,
          });
        }
      }
      if (out.length === 0) {
        out.push({
          food: "Great job!",
          reason: `${baby.name}'s nutrition is on track today.`,
          benefit:
            "Keep up the variety. Try rotating new foods to expand the palate.",
        });
      }
      setSuggestions(out);
      setLoading(false);
    }, 1200);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-peach-100 px-2.5 py-0.5 text-[10px] font-semibold text-peach-600">
            <Sparkles size={10} /> PRO • AI-powered
          </div>
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            Meal suggestions
          </h1>
        </div>
        {isPro && (
          <button
            onClick={generate}
            disabled={loading}
            className="flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2 text-sm font-medium text-stone-700 transition hover:bg-stone-200 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        )}
      </div>

      {!isPro ? (
        <section className="rounded-3xl bg-stone-100 p-8 text-center ring-1 ring-stone-200">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-peach-100 text-peach-600">
            <Lock size={22} />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">
            Pro feature
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            Get AI-powered meal ideas based on your baby's age, allergies, and
            today's nutrient gaps.
          </p>
          <button
            onClick={() => setPaywall(true)}
            className="mt-5 rounded-full bg-peach-500 px-6 py-2.5 font-semibold text-white shadow-md"
          >
            Unlock with Pro
          </button>
        </section>
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl bg-white p-5 ring-1 ring-stone-100"
            >
              <div className="mb-2 h-5 w-1/3 rounded bg-stone-100" />
              <div className="mb-1 h-4 w-3/4 rounded bg-stone-100" />
              <div className="h-4 w-2/3 rounded bg-stone-100" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {suggestions.map((s, i) => (
            <div
              key={i}
              className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-100"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-mint-100 text-mint-500">
                  <Apple size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-stone-900">{s.food}</h3>
                  <p className="mt-1 text-sm text-stone-600">{s.reason}</p>
                  <p className="mt-2 rounded-xl bg-cream-100 p-3 text-xs text-stone-700">
                    {s.benefit}
                  </p>
                </div>
              </div>
            </div>
          ))}
          <Link
            href="/log"
            className="block w-full rounded-full bg-peach-500 py-3 text-center font-semibold text-white shadow-md transition hover:bg-peach-600"
          >
            Log a suggested food
          </Link>
        </div>
      )}

      <Paywall
        open={paywall}
        onClose={() => setPaywall(false)}
        reason="Get AI-powered meal ideas tailored to your baby's needs."
      />
    </div>
  );
}

function unitFor(key: NutrientKey): string {
  const units: Record<string, string> = {
    protein: "g",
    iron: "mg",
    calcium: "mg",
    fiber: "g",
    vitaminC: "mg",
    vitaminD: "mcg",
  };
  return units[key] ?? "";
}
