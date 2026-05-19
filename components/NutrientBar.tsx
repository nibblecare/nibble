"use client";

import { clamp } from "@/lib/utils";

export function NutrientBar({
  label,
  current,
  goal,
  unit,
}: {
  label: string;
  current: number;
  goal: number;
  unit: string;
}) {
  const pct = goal > 0 ? clamp((current / goal) * 100, 0, 100) : 0;
  const color =
    pct >= 100
      ? "bg-mint-400"
      : pct >= 75
      ? "bg-mint-300"
      : pct >= 50
      ? "bg-peach-300"
      : "bg-peach-400";

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-stone-700">{label}</span>
        <span className="text-xs text-stone-500">
          <span className="font-semibold text-stone-900">
            {fmt(current)}
          </span>{" "}
          / {fmt(goal)} {unit}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function fmt(n: number): string {
  if (n < 10) return n.toFixed(1).replace(/\.0$/, "");
  return Math.round(n).toString();
}
