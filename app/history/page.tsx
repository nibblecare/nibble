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

type RangeKey = "7" | "30" | "90" | "custom";

function isoDate(d: Date): string {
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().split("T")[0];
}

function todayIso(): string {
  return isoDate(new Date());
}

function nDaysAgoIso(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return isoDate(d);
}

function buildDayList(startIso: string, endIso: string) {
  const out: { date: string; label: string }[] = [];
  // Iterate using local-midnight Date objects to dodge DST drift.
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  // Hard ceiling to keep the page snappy on huge ranges.
  let guard = 0;
  for (let d = new Date(start); d <= end && guard < 400; d.setDate(d.getDate() + 1)) {
    const iso = isoDate(new Date(d));
    out.push({
      date: iso,
      label: d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year:
          new Date(start).getFullYear() !== new Date(end).getFullYear()
            ? "numeric"
            : undefined,
      }),
    });
    guard++;
  }
  return out;
}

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

  // Range picker state. Default = last 7 days.
  const [rangeKey, setRangeKey] = useState<RangeKey>("7");
  const [customStart, setCustomStart] = useState(() => nDaysAgoIso(13));
  const [customEnd, setCustomEnd] = useState(() => todayIso());

  // Resolve the active [start, end] window from the selected range.
  const { startDate, endDate } = useMemo(() => {
    if (rangeKey === "custom") {
      const s = customStart || nDaysAgoIso(7);
      const e = customEnd || todayIso();
      // Defensive: if user inverted them, swap.
      return s <= e
        ? { startDate: s, endDate: e }
        : { startDate: e, endDate: s };
    }
    const days = Number(rangeKey);
    return { startDate: nDaysAgoIso(days - 1), endDate: todayIso() };
  }, [rangeKey, customStart, customEnd]);

  const selectedDays = useMemo(
    () => buildDayList(startDate, endDate),
    [startDate, endDate],
  );

  // Weekly-report rollup is always the last 7 days, independent of the
  // browse range — it's a fixed "this week" snapshot for Pro.
  const last7Days = useMemo(
    () => buildDayList(nDaysAgoIso(6), todayIso()),
    [],
  );

  if (!user || !baby) return null;
  const months = ageInMonths(baby.birthdate);
  const goals = getGuidelinesForAge(months, user.customGoals);

  const dayTotals = selectedDays.map(({ date, label }) => {
    const dayFoods = foods.filter((f) => f.date === date);
    const totals = dayFoods.reduce(
      (acc, f) => addTotals(acc, f.nutrition),
      emptyTotals(),
    );
    return { date, label, foods: dayFoods, totals };
  });

  const weeklyAvg = useMemo(() => {
    const sum = last7Days
      .map(({ date }) =>
        foods
          .filter((f) => f.date === date)
          .reduce((acc, f) => addTotals(acc, f.nutrition), emptyTotals()),
      )
      .reduce((acc, t) => addTotals(acc, t), emptyTotals());
    return {
      calories: sum.calories / 7,
      protein: sum.protein / 7,
      iron: sum.iron / 7,
      calcium: sum.calcium / 7,
    };
  }, [last7Days, foods]);

  // Title reflects the active range.
  const headerLabel =
    rangeKey === "custom"
      ? `${selectedDays.length} days`
      : `Last ${rangeKey} days`;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            History · {headerLabel}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            See how {baby.name}&apos;s tracking is going. Tap a day for full
            nutrient details.
          </p>
        </div>
        <div className="flex-shrink-0">
          <ProfileSwitcher />
        </div>
      </div>

      {/* Range picker */}
      <RangePicker
        rangeKey={rangeKey}
        setRangeKey={setRangeKey}
        customStart={customStart}
        setCustomStart={setCustomStart}
        customEnd={customEnd}
        setCustomEnd={setCustomEnd}
      />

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
            const isToday = date === todayIso();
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

function RangePicker({
  rangeKey,
  setRangeKey,
  customStart,
  setCustomStart,
  customEnd,
  setCustomEnd,
}: {
  rangeKey: RangeKey;
  setRangeKey: (r: RangeKey) => void;
  customStart: string;
  setCustomStart: (v: string) => void;
  customEnd: string;
  setCustomEnd: (v: string) => void;
}) {
  const presets: { key: RangeKey; label: string }[] = [
    { key: "7", label: "7 days" },
    { key: "30", label: "30 days" },
    { key: "90", label: "90 days" },
    { key: "custom", label: "Custom" },
  ];

  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-100">
      <div className="flex flex-wrap gap-2">
        {presets.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => setRangeKey(key)}
            className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold transition sm:flex-none sm:px-5 ${
              rangeKey === key
                ? "bg-peach-500 text-white shadow-sm"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {rangeKey === "custom" && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-stone-100 pt-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              From
            </span>
            <input
              type="date"
              value={customStart}
              max={customEnd || todayIso()}
              onChange={(e) => setCustomStart(e.target.value)}
              className="block w-full appearance-none rounded-xl border border-stone-200 bg-cream-50 px-3 py-2.5 text-left text-sm text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:m-0"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              To
            </span>
            <input
              type="date"
              value={customEnd}
              min={customStart || undefined}
              max={todayIso()}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="block w-full appearance-none rounded-xl border border-stone-200 bg-cream-50 px-3 py-2.5 text-left text-sm text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:m-0"
            />
          </label>
        </div>
      )}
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
