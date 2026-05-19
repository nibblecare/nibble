"use client";

import { clamp } from "@/lib/utils";

export function NutrientRing({
  label,
  current,
  goal,
  unit,
  color = "#FF8F3E",
  size = 100,
}: {
  label: string;
  current: number;
  goal: number;
  unit: string;
  color?: string;
  size?: number;
}) {
  const pct = goal > 0 ? clamp((current / goal) * 100, 0, 100) : 0;
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F0E9DD"
            strokeWidth={8}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-stone-900">
            {Math.round(current)}
          </span>
          <span className="text-[10px] text-stone-500">/{Math.round(goal)}{unit}</span>
        </div>
      </div>
      <p className="mt-2 text-xs font-medium text-stone-700">{label}</p>
    </div>
  );
}
