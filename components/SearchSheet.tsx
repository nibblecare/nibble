"use client";

import { useEffect, useRef, useState } from "react";
import {
  Search,
  AlertTriangle,
  X,
  Sparkles,
  Loader2,
  Save,
} from "lucide-react";
import { searchCuratedFoods } from "@/lib/curated-foods/data";
import { allergenLabel } from "@/lib/constants";
import { isAgeAppropriate } from "@/lib/nutrients/safety";
import {
  ageInMonths,
  generateId,
  todayISO,
  nowTimeHHMM,
  isoForTimeToday,
} from "@/lib/utils";
import { addFood } from "@/lib/storage";
import { scaleTotals } from "@/lib/nutrients/guidelines";
import { useUser, useActiveBaby } from "@/lib/hooks";
import {
  getCachedAiFood,
  setCachedAiFood,
  searchAiCache,
} from "@/lib/ai-food-cache";
import { NutritionBreakdown } from "@/components/NutritionBreakdown";
import { PregnancyFoodWarning } from "@/components/PregnancyFoodWarning";
import { getPregnancyWarnings } from "@/lib/nutrients/pregnancy-safety";
import { hasPregnancyData } from "@/lib/types";
import type { FoodSearchResult, NutrientTotals } from "@/lib/types";

/**
 * Full-screen search sheet — same UX as the old /log page but mounted as a
 * modal so it can be opened directly from the dashboard.
 */
export function SearchSheet({
  open,
  onClose,
  initialQuery = "",
}: {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
}) {
  const user = useUser();
  const baby = useActiveBaby();
  const [query, setQuery] = useState(initialQuery);
  const [selected, setSelected] = useState<FoodSearchResult | null>(null);
  const [curatedResults, setCuratedResults] = useState<FoodSearchResult[]>([]);
  const [cachedAiResults, setCachedAiResults] = useState<FoodSearchResult[]>(
    [],
  );
  const [aiResult, setAiResult] = useState<FoodSearchResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const babyMonths = baby ? ageInMonths(baby.birthdate) : 0;

  // Sync query from props
  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, initialQuery]);

  // Lock body scroll when open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Search logic
  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    setAiResult(null);
    setAiError(null);

    if (q.length === 0) {
      setCuratedResults(searchCuratedFoods("", 24));
      setCachedAiResults([]);
      setAiLoading(false);
      aiAbortRef.current?.abort();
      return;
    }

    const curated = searchCuratedFoods(q, 12);
    setCuratedResults(curated);

    const cached = searchAiCache(q, 6).filter(
      (f) => !curated.some((c) => c.id === f.id),
    );
    setCachedAiResults(cached);

    const normalizedQuery = q.toLowerCase();
    const hasExactMatch = curated.some((c) => {
      const name = c.name.toLowerCase();
      return name === normalizedQuery || name.startsWith(normalizedQuery + " ");
    });
    const alreadyCached = !!getCachedAiFood(q);

    aiAbortRef.current?.abort();
    if (!alreadyCached && !hasExactMatch && q.length >= 3) {
      const controller = new AbortController();
      aiAbortRef.current = controller;
      const timer = setTimeout(() => {
        runAiEstimate(q, controller);
      }, 600);

      return () => {
        clearTimeout(timer);
        controller.abort();
      };
    }
    setAiLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  async function runAiEstimate(q: string, controller: AbortController) {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/food/estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (res.status === 503) {
        setAiError("AI search isn't configured.");
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as
        | {
            ok: true;
            food: {
              name: string;
              portionGrams: number;
              portionLabel: string;
              confidence: "high" | "medium" | "low";
              nutritionPer100g: NutrientTotals;
              allergenTags: string[];
              minAgeMonths: number;
            };
          }
        | { ok: false; error: string };
      if (!data.ok) return;

      const food: FoodSearchResult = {
        id: `ai-${q.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name: data.food.name,
        source: "snap-scan",
        defaultPortionGrams: data.food.portionGrams,
        defaultPortionLabel: data.food.portionLabel,
        nutritionPer100g: data.food.nutritionPer100g,
        allergenTags: data.food.allergenTags,
        ageAppropriate: { min: data.food.minAgeMonths },
      };
      setAiResult(food);
      setCachedAiFood(q, food);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
    } finally {
      if (!controller.signal.aborted) setAiLoading(false);
    }
  }

  if (!open) return null;

  const results: FoodSearchResult[] = [
    ...curatedResults,
    ...cachedAiResults,
    ...(aiResult ? [aiResult] : []),
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-cream-50 flex flex-col"
        // Prevent background scroll bleed-through on iOS
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with search input + close */}
        <header className="flex items-center gap-2 border-b border-stone-200 bg-white px-4 py-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
          <div className="relative flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any food — AI fills in the rest"
              className="w-full rounded-2xl border border-stone-200 bg-white py-3 pl-11 pr-11 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
            {aiLoading && (
              <Loader2
                size={18}
                className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-mint-500"
              />
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </header>

        {/* Scrollable results */}
        <div className="flex-1 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-3">
          {aiError && (
            <div className="mb-3 flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
              <span>{aiError}</span>
            </div>
          )}

          {aiLoading && results.length === 0 && query.trim().length >= 3 && (
            <div className="rounded-2xl bg-mint-50 p-6 text-center ring-1 ring-mint-200">
              <div className="mx-auto mb-2 inline-flex items-center gap-2 text-sm font-medium text-mint-500">
                <Loader2 size={16} className="animate-spin" />
                Estimating nutrition for "{query}"…
              </div>
            </div>
          )}

          {!aiLoading && results.length === 0 && query.trim().length > 0 && (
            <div className="rounded-2xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-100">
              No matches for "{query}".
            </div>
          )}

          <div className="space-y-2">
            {results.map((food) => {
              const ageCheck = isAgeAppropriate(babyMonths, food);
              const allergens = baby?.allergies ?? [];
              const matchedAllergens = food.allergenTags.filter((a) =>
                allergens.includes(a),
              );
              const isAi = food.source === "snap-scan";
              return (
                <button
                  key={food.id}
                  onClick={() => setSelected(food)}
                  className="w-full rounded-2xl bg-white p-4 text-left ring-1 ring-stone-100 transition active:bg-stone-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium text-stone-900">
                          {food.name}
                        </p>
                        {food.brand && (
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                            {food.brand}
                          </span>
                        )}
                        {isAi && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-mint-100 px-2 py-0.5 text-[10px] font-semibold text-mint-500">
                            <Sparkles size={10} /> AI
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-stone-500">
                        Per {food.defaultPortionLabel} •{" "}
                        {Math.round(
                          (food.nutritionPer100g.calories *
                            food.defaultPortionGrams) /
                            100,
                        )}{" "}
                        kcal •{" "}
                        {(
                          (food.nutritionPer100g.protein *
                            food.defaultPortionGrams) /
                          100
                        ).toFixed(1)}
                        g protein
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {!ageCheck.appropriate && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                            <AlertTriangle size={10} /> {ageCheck.warning}
                          </span>
                        )}
                        {matchedAllergens.map((a) => (
                          <span
                            key={a}
                            className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700"
                          >
                            <AlertTriangle size={10} /> {allergenLabel(a)} allergy
                          </span>
                        ))}
                        {food.allergenTags
                          .filter((a) => !matchedAllergens.includes(a))
                          .map((a) => (
                            <span
                              key={a}
                              className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500"
                            >
                              {allergenLabel(a)}
                            </span>
                          ))}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {selected && (
          <AddFoodModal
            food={selected}
            onClose={() => setSelected(null)}
            onSave={() => {
              setSelected(null);
              onClose();
            }}
          />
        )}
      </div>
    </>
  );
}

function AddFoodModal({
  food,
  onClose,
  onSave,
}: {
  food: FoodSearchResult;
  onClose: () => void;
  onSave: () => void;
}) {
  const activeBaby = useActiveBaby();
  const [portionGrams, setPortionGrams] = useState(food.defaultPortionGrams);
  const [loggedTime, setLoggedTime] = useState(nowTimeHHMM);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function save() {
    setSaving(true);
    setSaveError(null);
    const factor = portionGrams / 100;
    const nutrition = scaleTotals(food.nutritionPer100g, factor);
    if (!activeBaby) {
      setSaveError("No active profile — please create one first.");
      setSaving(false);
      return;
    }
    const ok = addFood({
      id: generateId(),
      babyId: activeBaby.id,
      date: todayISO(),
      loggedAt: isoForTimeToday(loggedTime),
      name: food.name,
      brand: food.brand,
      source: food.source,
      usdaFdcId: food.usdaFdcId,
      portionGrams,
      portionLabel:
        portionGrams === food.defaultPortionGrams
          ? food.defaultPortionLabel
          : `${portionGrams}g`,
      nutrition,
      allergenTags: food.allergenTags,
      chokingHazardForUnder: food.chokingHazardForUnder,
    });
    if (!ok) {
      setSaving(false);
      setSaveError("Couldn't save — your device storage is full.");
      return;
    }
    onSave();
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 className="font-display text-xl font-semibold text-stone-900">
              {food.name}
            </h3>
            {food.brand && (
              <p className="text-sm text-stone-500">{food.brand}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-stone-400 hover:bg-stone-100"
          >
            <X size={20} />
          </button>
        </div>

        {/* Portion */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Portion size
          </span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={portionGrams}
              onChange={(e) => setPortionGrams(Number(e.target.value) || 0)}
              className="w-24 rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
            <span className="text-sm text-stone-500">grams</span>
            <button
              onClick={() => setPortionGrams(food.defaultPortionGrams)}
              className="ml-auto text-xs font-medium text-peach-600"
            >
              Reset
            </button>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Default: {food.defaultPortionLabel}
          </p>
        </label>

        {/* Time eaten */}
        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Time eaten
          </span>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={loggedTime}
              onChange={(e) => setLoggedTime(e.target.value)}
              className="rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
            <button
              type="button"
              onClick={() => setLoggedTime(nowTimeHHMM())}
              className="ml-auto text-xs font-medium text-peach-600"
            >
              Now
            </button>
          </div>
        </label>

        {/* Pregnancy food-safety warnings (warn-only; never blocks save) */}
        {hasPregnancyData(activeBaby) && (() => {
          const warnings = getPregnancyWarnings(food.name);
          return warnings.length > 0 ? (
            <div className="mt-4">
              <PregnancyFoodWarning warnings={warnings} />
            </div>
          ) : null;
        })()}

        {/* Full breakdown */}
        <div className="mt-5">
          <NutritionBreakdown
            nutritionPer100g={food.nutritionPer100g}
            portionGrams={portionGrams}
          />
        </div>

        {saveError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0 text-red-600" />
            <p className="text-xs text-red-700">{saveError}</p>
          </div>
        )}

        <button
          onClick={save}
          disabled={saving}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
        >
          <Save size={16} />
          {saving ? "Saving..." : "Add to today"}
        </button>
      </div>
    </div>
  );
}
