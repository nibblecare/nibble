"use client";

import { useState } from "react";
import { Plus, X, Trash2, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";
import { useUser, useActiveBaby, useGrowthEntries } from "@/lib/hooks";
import { addGrowthEntry, deleteGrowthEntry } from "@/lib/storage";
import { generateId, ageInMonths } from "@/lib/utils";
import { hasPregnancyData } from "@/lib/types";
import { SonogramAlbum } from "@/components/SonogramAlbum";

export default function GrowthPage() {
  return (
    <AppShell>
      <GrowthContent />
    </AppShell>
  );
}

function GrowthContent() {
  const user = useUser();
  const baby = useActiveBaby();
  const entries = useGrowthEntries();
  const [adding, setAdding] = useState(false);

  if (!user || !baby) return null;

  // Pregnancy mode: sonogram album takes over the page.
  if (hasPregnancyData(baby)) {
    return <SonogramAlbum baby={baby} />;
  }

  const months = ageInMonths(baby.birthdate);

  // Latest values
  const latest = entries[entries.length - 1];
  const percentile = latest?.weightKg
    ? estimateWeightPercentile(latest.weightKg, months, baby.sex)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            Growth tracking
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Weight, height, and head circumference
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <ProfileSwitcher />
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-2 rounded-full bg-peach-500 px-4 py-2 font-semibold text-white shadow-md transition hover:bg-peach-600"
          >
            <Plus size={16} /> Log
          </button>
        </div>
      </div>

      {/* Latest stats */}
      {latest ? (
        <section className="rounded-3xl bg-gradient-to-br from-sky-100 via-cream-50 to-mint-100 p-6 shadow-sm ring-1 ring-sky-200">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-sky-500">
            <TrendingUp size={14} /> Latest measurements
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Stat
              label="Weight"
              value={latest.weightKg ? `${latest.weightKg} kg` : "—"}
            />
            <Stat
              label="Height"
              value={latest.heightCm ? `${latest.heightCm} cm` : "—"}
            />
            <Stat
              label="Head"
              value={
                latest.headCircumferenceCm
                  ? `${latest.headCircumferenceCm} cm`
                  : "—"
              }
            />
          </div>
          {percentile !== null && (
            <div className="mt-4 rounded-2xl bg-white/60 p-3">
              <p className="text-sm">
                <span className="font-semibold text-stone-900">
                  ~{percentile}th percentile
                </span>{" "}
                <span className="text-stone-600">for weight (WHO standard)</span>
              </p>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-3xl bg-white p-8 text-center ring-1 ring-stone-100">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-100 text-sky-500">
            <TrendingUp size={20} />
          </div>
          <p className="font-medium text-stone-700">No measurements yet</p>
          <p className="mt-1 text-sm text-stone-500">
            Add {baby.name}'s first weigh-in to start tracking growth.
          </p>
          <button
            onClick={() => setAdding(true)}
            className="mt-4 rounded-full bg-peach-500 px-5 py-2 text-sm font-medium text-white"
          >
            Add measurement
          </button>
        </section>
      )}

      {/* History */}
      {entries.length > 0 && (
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <h2 className="mb-4 font-display text-lg font-semibold text-stone-900">
            History
          </h2>
          <ul className="space-y-2">
            {entries
              .slice()
              .reverse()
              .map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between rounded-2xl bg-cream-50 p-4 ring-1 ring-stone-100"
                >
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      {new Date(g.measuredAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                    <p className="text-xs text-stone-500">
                      {g.weightKg && `${g.weightKg}kg`}
                      {g.weightKg && g.heightCm && " • "}
                      {g.heightCm && `${g.heightCm}cm`}
                      {(g.weightKg || g.heightCm) && g.headCircumferenceCm && " • "}
                      {g.headCircumferenceCm && `${g.headCircumferenceCm}cm head`}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteGrowthEntry(g.id)}
                    className="rounded-full p-2 text-stone-400 hover:bg-stone-100 hover:text-red-500"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {adding && <AddGrowthModal onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddGrowthModal({ onClose }: { onClose: () => void }) {
  const baby = useActiveBaby();
  const [weight, setWeight] = useState("");
  const [height, setHeight] = useState("");
  const [head, setHead] = useState("");

  function save() {
    if (!baby) {
      onClose();
      return;
    }
    addGrowthEntry({
      id: generateId(),
      babyId: baby.id,
      measuredAt: new Date().toISOString(),
      weightKg: weight ? parseFloat(weight) : undefined,
      heightCm: height ? parseFloat(height) : undefined,
      headCircumferenceCm: head ? parseFloat(head) : undefined,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-slide-up rounded-t-3xl bg-white p-6 sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold">
            New measurement
          </h3>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-stone-400 hover:bg-stone-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <NumField label="Weight (kg)" value={weight} setValue={setWeight} placeholder="e.g. 8.2" />
          <NumField label="Height (cm)" value={height} setValue={setHeight} placeholder="e.g. 70" />
          <NumField label="Head circumference (cm)" value={head} setValue={setHead} placeholder="e.g. 44" />
        </div>

        <button
          onClick={save}
          disabled={!weight && !height && !head}
          className="mt-6 w-full rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md disabled:opacity-50"
        >
          Save measurement
        </button>
      </div>
    </div>
  );
}

function NumField({
  label,
  value,
  setValue,
  placeholder,
}: {
  label: string;
  value: string;
  setValue: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </span>
      <input
        type="number"
        step="0.1"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
      />
    </label>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-stone-600">
        {label}
      </p>
      <p className="mt-0.5 text-xl font-bold text-stone-900">{value}</p>
    </div>
  );
}

/** Rough WHO percentile estimate — for demo only. Real impl uses WHO LMS tables. */
function estimateWeightPercentile(
  weightKg: number,
  ageMonths: number,
  sex: "male" | "female" | "unspecified",
): number {
  // Simplified linear approximation, NOT medically accurate
  const expected = sex === "female" ? 7 + ageMonths * 0.4 : 7.5 + ageMonths * 0.42;
  const ratio = weightKg / expected;
  if (ratio < 0.85) return 5;
  if (ratio < 0.92) return 25;
  if (ratio < 1.05) return 50;
  if (ratio < 1.15) return 75;
  return 95;
}
