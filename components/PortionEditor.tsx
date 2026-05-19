"use client";

import { Minus, Plus } from "lucide-react";
import { clamp } from "@/lib/utils";

/**
 * Lets users adjust the actual portion their baby ate, since AI estimates
 * assume the full serving. Recalculates nutrition live.
 */
export function PortionEditor({
  defaultGrams,
  defaultLabel,
  valueGrams,
  onChange,
}: {
  defaultGrams: number;
  defaultLabel: string;
  valueGrams: number;
  onChange: (grams: number) => void;
}) {
  // Slider range adapts to the default portion. Babies might eat anywhere
  // from a few grams to ~2× the suggested serving.
  const min = 5;
  const max = Math.max(50, Math.ceil((defaultGrams * 2) / 5) * 5);
  const step = defaultGrams >= 50 ? 5 : 1;

  function set(g: number) {
    onChange(clamp(Math.round(g), min, max));
  }

  const pct = Math.round((valueGrams / defaultGrams) * 100);

  return (
    <section className="rounded-2xl bg-cream-100 p-4 ring-1 ring-stone-200">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Portion eaten
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            AI estimate: {defaultLabel}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-bold text-stone-900">
            {valueGrams} <span className="text-sm font-normal text-stone-500">g</span>
          </p>
          <p className="text-[11px] text-stone-500">
            {pct}% of estimate
          </p>
        </div>
      </div>

      {/* +/- and number input */}
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => set(valueGrams - step)}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white text-stone-700 shadow-sm ring-1 ring-stone-200 transition active:bg-stone-50"
          aria-label="Decrease"
        >
          <Minus size={16} />
        </button>
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={valueGrams}
          onChange={(e) => set(Number(e.target.value) || 0)}
          inputMode="numeric"
          className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-base font-semibold text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
        />
        <button
          type="button"
          onClick={() => set(valueGrams + step)}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-white text-stone-700 shadow-sm ring-1 ring-stone-200 transition active:bg-stone-50"
          aria-label="Increase"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Slider */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={valueGrams}
        onChange={(e) => set(Number(e.target.value))}
        className="w-full accent-peach-500"
      />
      <div className="mt-1 flex justify-between text-[10px] text-stone-400">
        <span>{min}g</span>
        <span>{max}g</span>
      </div>

      {/* Quick fractions */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {[
          { label: "¼", frac: 0.25 },
          { label: "½", frac: 0.5 },
          { label: "¾", frac: 0.75 },
          { label: "Full", frac: 1 },
        ].map((q) => {
          const target = Math.round(defaultGrams * q.frac);
          const active = Math.abs(valueGrams - target) <= 1;
          return (
            <button
              key={q.label}
              type="button"
              onClick={() => set(target)}
              className={`rounded-xl py-2 text-sm font-semibold transition ${
                active
                  ? "bg-peach-500 text-white shadow-sm"
                  : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {q.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
