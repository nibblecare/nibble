"use client";

import { useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { DIETARY_RESTRICTIONS } from "@/lib/constants";

const LABELS: Record<string, string> = {
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  kosher: "Kosher",
  halal: "Halal",
  "gluten-free": "Gluten-free",
  "dairy-free": "Dairy-free",
};

function prettyLabel(key: string): string {
  if (LABELS[key]) return LABELS[key];
  return key
    .split(/[\s-]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function DietaryRestrictionEditor({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const commonSet = new Set<string>(DIETARY_RESTRICTIONS);
  const customs = selected.filter((s) => !commonSet.has(s));

  function toggle(a: string) {
    onChange(
      selected.includes(a) ? selected.filter((x) => x !== a) : [...selected, a],
    );
  }

  function addCustom() {
    const value = customInput.trim().toLowerCase();
    if (!value || selected.includes(value)) {
      setCustomInput("");
      return;
    }
    onChange([...selected, value]);
    setCustomInput("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function removeCustom(a: string) {
    onChange(selected.filter((x) => x !== a));
  }

  function openCustom() {
    setShowCustomInput(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {DIETARY_RESTRICTIONS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => toggle(a)}
            className={`flex items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
              selected.includes(a)
                ? "bg-mint-100 text-mint-500 ring-2 ring-mint-300"
                : "bg-cream-50 text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
            }`}
          >
            {selected.includes(a) && <Check size={14} />}
            {prettyLabel(a)}
          </button>
        ))}

        <button
          type="button"
          onClick={openCustom}
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
            showCustomInput || customs.length > 0
              ? "bg-mint-100 text-mint-500 ring-2 ring-mint-300"
              : "bg-cream-50 text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"
          }`}
        >
          <Plus size={14} />
          Other
        </button>
      </div>

      {(showCustomInput || customs.length > 0) && (
        <div className="mt-3 rounded-2xl bg-cream-100 p-3 ring-1 ring-stone-200">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-600">
              Type a custom restriction
            </span>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustom();
                  }
                }}
                placeholder="e.g. low-sugar, no-pork..."
                className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-mint-300 focus:outline-none focus:ring-2 focus:ring-mint-200"
              />
              <button
                type="button"
                onClick={addCustom}
                disabled={!customInput.trim()}
                className="rounded-xl bg-mint-400 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
              >
                Add
              </button>
            </div>
          </label>

          {customs.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {customs.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1 rounded-full bg-mint-100 px-2.5 py-1 text-xs font-medium text-mint-500 ring-1 ring-mint-200"
                >
                  {prettyLabel(a)}
                  <button
                    type="button"
                    onClick={() => removeCustom(a)}
                    className="rounded-full p-0.5 hover:bg-mint-200"
                    aria-label={`Remove ${a}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
