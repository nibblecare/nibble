"use client";

import { AlertTriangle, Info, ShieldAlert } from "lucide-react";
import type { PregnancyWarning } from "@/lib/nutrients/pregnancy-safety";

/**
 * Renders pregnancy food-safety warnings as inline banners. Warn-only
 * (never blocks the save) — mirrors the existing choking-hazard UX so
 * the user retains full control.
 *
 * Severity → visual treatment:
 *   - avoid    → red banner, ShieldAlert icon
 *   - caution  → amber banner, AlertTriangle icon
 *   - limit    → blue banner, Info icon
 */
export function PregnancyFoodWarning({
  warnings,
}: {
  warnings: PregnancyWarning[];
}) {
  if (warnings.length === 0) return null;

  // Show highest-severity warnings first.
  const sorted = [...warnings].sort((a, b) => order(a.severity) - order(b.severity));

  return (
    <div className="space-y-2">
      {sorted.map((w, i) => (
        <SingleWarning key={i} warning={w} />
      ))}
    </div>
  );
}

function SingleWarning({ warning }: { warning: PregnancyWarning }) {
  const style = STYLES[warning.severity];
  const Icon = style.Icon;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-2xl px-4 py-3 text-sm ring-1 ${style.bg} ${style.ring}`}
    >
      <Icon size={18} className={`mt-0.5 flex-shrink-0 ${style.icon}`} />
      <div className="min-w-0 flex-1">
        <p className={`text-xs font-semibold uppercase tracking-wider ${style.label}`}>
          {LABEL[warning.severity]} during pregnancy
        </p>
        <p className={`mt-0.5 ${style.text}`}>{warning.reason}</p>
      </div>
    </div>
  );
}

const STYLES: Record<
  PregnancyWarning["severity"],
  {
    bg: string;
    ring: string;
    icon: string;
    label: string;
    text: string;
    Icon: typeof ShieldAlert;
  }
> = {
  avoid: {
    bg: "bg-red-50",
    ring: "ring-red-200",
    icon: "text-red-500",
    label: "text-red-600",
    text: "text-red-900",
    Icon: ShieldAlert,
  },
  caution: {
    bg: "bg-amber-50",
    ring: "ring-amber-200",
    icon: "text-amber-500",
    label: "text-amber-600",
    text: "text-amber-900",
    Icon: AlertTriangle,
  },
  limit: {
    bg: "bg-sky-50",
    ring: "ring-sky-200",
    icon: "text-sky-500",
    label: "text-sky-600",
    text: "text-sky-900",
    Icon: Info,
  },
};

const LABEL: Record<PregnancyWarning["severity"], string> = {
  avoid: "Avoid",
  caution: "Heat thoroughly",
  limit: "Limit",
};

function order(s: PregnancyWarning["severity"]): number {
  return s === "avoid" ? 0 : s === "caution" ? 1 : 2;
}
