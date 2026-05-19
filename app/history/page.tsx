"use client";

import Link from "next/link";
import { Lock, Calendar, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { NutritionBreakdown } from "@/components/NutritionBreakdown";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";
import { useUser, useActiveBaby, useFoods } from "@/lib/hooks";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
} from "@/lib/nutrients/guidelines";
import { ageInMonths, formatTime } from "@/lib/utils";
import type { FoodEntry } from "@/lib/types";

export default function HistoryPage() {
  return (
    <AppShell>
      <HistoryContent />
    </AppShell>
  );
}

function HistoryContent() {
  const user = useUser();
  const baby = useActiveBaby();
  const foods = useFoods();
  const isPro = user?.planType === "pro";
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const last7Days = useMemo(() => {
    const days: { date: string; label: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const tzOffset = d.getTimezoneOffset() * 60000;
      const iso = new Date(d.getTime() - tzOffset).toISOString().split("T")[0];
      days.push({
        date: iso,
        label: d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }),
      });
    }
    return days;
  }, []);

  if (!user || !baby) return null;
  const months = ageInMonths(baby.birthdate);
  const goals = getGuidelinesForAge(months, user.customGoals);

  const dayTotals = last7Days.map(({ date, label }) => {
    const dayFoods = foods.filter((f) => f.date === date);
    const totals = dayFoods.reduce(
      (acc, f) => addTotals(acc, f.nutrition),
      emptyTotals(),
    );
    return { date, label, foods: dayFoods, totals };
  });

  const weeklyAvg = useMemo(() => {
    const sum = dayTotals.reduce(
      (acc, d) => addTotals(acc, d.totals),
      emptyTotals(),
    );
    return {
      calories: sum.calories / 7,
      protein: sum.protein / 7,
      iron: sum.iron / 7,
      calcium: sum.calcium / 7,
    };
  }, [dayTotals]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            7-day history
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            See how {baby.name}'s tracking is going. Tap a day for full nutrient details.
          </p>
        </div>
        <div className="flex-shrink-0">
          <ProfileSwitcher />
        </div>
      </div>

      {/* Weekly Report - Pro */}
      <section
        className={`relative overflow-hidden rounded-3xl p-6 ring-1 ${
          isPro
            ? "bg-gradient-to-br from-peach-100 via-cream-50 to-mint-100 ring-peach-200"
            : "bg-stone-100 ring-stone-200"
        }`}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-stone-900">
            Weekly Report
          </h2>
          {!isPro && (
            <span className="inline-flex items-center gap-1 rounded-full bg-peach-500 px-2.5 py-0.5 text-xs font-medium text-white">
              <Lock size={10} /> Pro
            </span>
          )}
        </div>
        {isPro ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Avg label="Avg calories" value={Math.round(weeklyAvg.calories)} target={goals.calories} unit="kcal" />
            <Avg label="Avg protein" value={weeklyAvg.protein.toFixed(1)} target={goals.protein} unit="g" />
            <Avg label="Avg iron" value={weeklyAvg.iron.toFixed(1)} target={goals.iron} unit="mg" />
            <Avg label="Avg calcium" value={Math.round(weeklyAvg.calcium)} target={goals.calcium} unit="mg" />
          </div>
        ) : (
          <div>
            <p className="text-sm text-stone-600">
              Detailed weekly reports including trends, averages, and PDF export
              for your pediatrician.
            </p>
            <Link
              href="/settings"
              className="mt-4 inline-block rounded-full bg-peach-500 px-5 py-2 text-sm font-semibold text-white"
            >
              Upgrade to Pro
            </Link>
          </div>
        )}
      </section>

      {/* Daily list */}
      <section className="space-y-3">
        {dayTotals
          .slice()
          .reverse()
          .map(({ date, label, foods: dayFoods, totals }) => {
            const pctCal = (totals.calories / goals.calories) * 100;
            const isToday = date === dayTotals[dayTotals.length - 1].date;
            const isExpanded = expandedDate === date;
            const canExpand = dayFoods.length > 0;

            return (
              <div
                key={date}
                className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-100"
              >
                {/* Header row — tap to expand */}
                <button
                  type="button"
                  disabled={!canExpand}
                  onClick={() =>
                    setExpandedDate(isExpanded ? null : date)
                  }
                  className={`block w-full p-5 text-left transition ${
                    canExpand ? "active:bg-stone-50" : "cursor-default"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Calendar size={16} className="text-stone-400" />
                      <p className="font-medium text-stone-900">
                        {label}
                        {isToday && (
                          <span className="ml-2 rounded-full bg-peach-100 px-2 py-0.5 text-[10px] font-semibold text-peach-600">
                            TODAY
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-stone-500">
                      <span>
                        {dayFoods.length}{" "}
                        {dayFoods.length === 1 ? "meal" : "meals"}
                      </span>
                      {canExpand && (
                        <ChevronDown
                          size={16}
                          className={`text-stone-400 transition-transform ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      )}
                    </div>
                  </div>

                  {dayFoods.length > 0 ? (
                    <>
                      <div className="mb-3 grid grid-cols-4 gap-2">
                        <DayStat label="Cal" value={Math.round(totals.calories)} unit="kcal" />
                        <DayStat label="Pro" value={totals.protein.toFixed(1)} unit="g" />
                        <DayStat label="Carbs" value={totals.carbs.toFixed(1)} unit="g" />
                        <DayStat label="Fat" value={totals.fat.toFixed(1)} unit="g" />
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-stone-100">
                        <div
                          className="h-full rounded-full bg-peach-400 transition-all"
                          style={{ width: `${Math.min(100, pctCal)}%` }}
                        />
                      </div>
                      <div className="mt-2 text-xs text-stone-500">
                        {Math.round(pctCal)}% of daily calorie goal
                      </div>
                    </>
                  ) : (
                    <p className="text-sm italic text-stone-400">
                      No meals logged
                    </p>
                  )}
                </button>

                {/* Expanded — full nutrient breakdown + food list */}
                {isExpanded && canExpand && (
                  <div className="border-t border-stone-100 bg-stone-50/50 p-5">
                    {/* Full nutrient breakdown — pass day totals as if they were
                        per-100g and 100g portion (factor=1) */}
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                      All nutrients
                    </p>
                    <NutritionBreakdown
                      nutritionPer100g={totals}
                      portionGrams={100}
                    />

                    {/* Meal list */}
                    <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                      Meals logged
                    </p>
                    <ul className="space-y-1.5">
                      {dayFoods
                        .slice()
                        .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt))
                        .map((f) => (
                          <MealRow key={f.id} food={f} />
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
      </section>
    </div>
  );
}

function MealRow({ food }: { food: FoodEntry }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-stone-100">
      {food.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={food.imageUrl}
          alt=""
          className="h-10 w-10 flex-shrink-0 rounded-lg object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-peach-100 text-xs font-bold text-peach-600">
          {food.name.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">
          {food.name}
        </p>
        <p className="truncate text-[11px] text-stone-500">
          {food.portionLabel} • {Math.round(food.nutrition.calories)} kcal
        </p>
      </div>
      <span className="flex-shrink-0 rounded-full bg-peach-100 px-2 py-0.5 text-[10px] font-medium text-peach-600">
        {formatTime(food.loggedAt)}
      </span>
    </li>
  );
}

function Avg({ label, value, target, unit }: { label: string; value: string | number; target: number; unit: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-0.5 text-xl font-bold text-stone-900">{value}</p>
      <p className="text-[10px] text-stone-500">target {Math.round(target)}{unit}</p>
    </div>
  );
}

function DayStat({ label, value, unit }: { label: string; value: string | number; unit: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-stone-400">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-stone-900">
        {value}
        <span className="ml-0.5 text-[10px] font-normal text-stone-400">{unit}</span>
      </p>
    </div>
  );
}
