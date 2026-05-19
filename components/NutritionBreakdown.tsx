"use client";

import type { NutrientKey, NutrientTotals } from "@/lib/types";
import {
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
  getGuidelinesForAge,
} from "@/lib/nutrients/guidelines";
import { useUser, useActiveBaby } from "@/lib/hooks";
import { ageInMonths } from "@/lib/utils";

/**
 * Full nutrition breakdown card. Renders all 15 tracked nutrients grouped
 * into three sections (Energy & macros / WHO priority / Other vitamins).
 *
 * Live-updates with the portion editor. If the user is logged in, shows
 * each value as a % of the baby's daily target.
 */

const MACROS: NutrientKey[] = ["calories", "protein", "carbs", "fat", "fiber"];
const WHO_PRIORITY: NutrientKey[] = [
  "iron",
  "zinc",
  "calcium",
  "vitaminA",
  "vitaminB6",
  "riboflavin",
  "folate",
];
const OTHER_VITAMINS: NutrientKey[] = ["vitaminC", "vitaminD", "vitaminB12"];

function formatValue(v: number, key: NutrientKey): string {
  if (key === "calories") return Math.round(v).toString();
  if (v >= 100) return Math.round(v).toString();
  if (v >= 10) return v.toFixed(1).replace(/\.0$/, "");
  if (v >= 1) return v.toFixed(1);
  if (v >= 0.1) return v.toFixed(2);
  if (v > 0) return v.toFixed(3);
  return "0";
}

export function NutritionBreakdown({
  nutritionPer100g,
  portionGrams,
  showPercentages = true,
}: {
  nutritionPer100g: NutrientTotals;
  portionGrams: number;
  showPercentages?: boolean;
}) {
  const user = useUser();
  const baby = useActiveBaby();
  const factor = portionGrams / 100;

  const goals = user && baby
    ? getGuidelinesForAge(ageInMonths(baby.birthdate), user.customGoals)
    : null;

  function valueFor(key: NutrientKey): number {
    return (nutritionPer100g[key] ?? 0) * factor;
  }

  function pctFor(key: NutrientKey): number | null {
    if (!goals || !showPercentages) return null;
    const goal = goals[key];
    if (!goal || goal === 0) return null;
    return Math.round((valueFor(key) / goal) * 100);
  }

  return (
    <div className="space-y-3 rounded-2xl bg-cream-100 p-3">
      <Section title="Energy & macros" keys={MACROS} valueFor={valueFor} pctFor={pctFor} cols="grid-cols-3 sm:grid-cols-5" />
      <Section title="WHO priority nutrients" keys={WHO_PRIORITY} valueFor={valueFor} pctFor={pctFor} cols="grid-cols-4" tint="mint" />
      <Section title="Other vitamins" keys={OTHER_VITAMINS} valueFor={valueFor} pctFor={pctFor} cols="grid-cols-3" tint="sky" />
      {goals && showPercentages && (
        <p className="px-1 text-[10px] text-stone-500">
          % is the share of {baby?.name || "baby"}'s daily target at this portion.
        </p>
      )}
    </div>
  );
}

function Section({
  title,
  keys,
  valueFor,
  pctFor,
  cols,
  tint = "peach",
}: {
  title: string;
  keys: NutrientKey[];
  valueFor: (k: NutrientKey) => number;
  pctFor: (k: NutrientKey) => number | null;
  cols: string;
  tint?: "peach" | "mint" | "sky";
}) {
  const dotTint = {
    peach: "bg-peach-400",
    mint: "bg-mint-400",
    sky: "bg-sky-400",
  }[tint];

  return (
    <section>
      <div className="mb-1.5 flex items-center gap-1.5 px-1">
        <span className={`h-1.5 w-1.5 rounded-full ${dotTint}`} />
        <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
          {title}
        </p>
      </div>
      <div className={`grid gap-2 ${cols}`}>
        {keys.map((key) => {
          const val = valueFor(key);
          const pct = pctFor(key);
          const pctColor =
            pct === null
              ? ""
              : pct >= 100
              ? "text-mint-500"
              : pct >= 50
              ? "text-stone-600"
              : "text-stone-400";
          return (
            <div
              key={key}
              className="rounded-xl bg-white p-2 text-center ring-1 ring-stone-100"
            >
              <p className="text-[10px] font-medium uppercase tracking-wide text-stone-500">
                {shortLabel(key)}
              </p>
              <p className="mt-0.5 text-sm font-bold text-stone-900">
                {formatValue(val, key)}
                <span className="ml-0.5 text-[10px] font-normal text-stone-400">
                  {NUTRIENT_UNITS[key]}
                </span>
              </p>
              {pct !== null && (
                <p className={`text-[10px] font-medium ${pctColor}`}>
                  {pct}%
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Shorter labels so they fit on small cards. */
function shortLabel(key: NutrientKey): string {
  const short: Partial<Record<NutrientKey, string>> = {
    calories: "Cal",
    protein: "Protein",
    carbs: "Carbs",
    fat: "Fat",
    fiber: "Fiber",
    iron: "Iron",
    zinc: "Zinc",
    calcium: "Calcium",
    vitaminA: "Vit A",
    vitaminB6: "Vit B6",
    vitaminB12: "Vit B12",
    vitaminC: "Vit C",
    vitaminD: "Vit D",
    riboflavin: "B2",
    folate: "Folate",
  };
  return short[key] ?? NUTRIENT_LABELS[key];
}
