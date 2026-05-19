"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Baby, Save } from "lucide-react";
import { SettingsSubPage } from "@/components/settings/SubPageShell";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import { DietaryRestrictionEditor } from "@/components/settings/DietaryRestrictionEditor";
import { useUser, useActiveBaby } from "@/lib/hooks";
import { updateBabyProfile } from "@/lib/storage";
import { formatBabyAge } from "@/lib/utils";

export default function BabyEditPage() {
  return (
    <SettingsSubPage title="Baby profile" subtitle="Update your baby's details">
      <BabyForm />
    </SettingsSubPage>
  );
}

function BabyForm() {
  const router = useRouter();
  const user = useUser();
  const baby = useActiveBaby();

  const [name, setName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "unspecified">(
    "unspecified",
  );
  const [allergies, setAllergies] = useState<string[]>([]);
  const [diet, setDiet] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Hydrate from the active profile when it loads
  useEffect(() => {
    if (!baby) return;
    setName(baby.name);
    setBirthdate(baby.birthdate);
    setSex(baby.sex);
    setAllergies(baby.allergies);
    setDiet(baby.dietaryRestrictions);
  }, [baby]);

  if (!user || !baby) return null;

  function save() {
    if (!baby) return;
    setSaving(true);
    updateBabyProfile({
      ...baby,
      name: name.trim(),
      birthdate,
      sex,
      allergies,
      dietaryRestrictions: diet,
    });
    setSaved(true);
    setSaving(false);
    setTimeout(() => router.push("/settings"), 700);
  }

  const ageLabel = birthdate ? formatBabyAge(birthdate) : "";
  const canSave = name.trim() && birthdate;

  return (
    <>
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Baby's name
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emma"
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Birthday
          </span>
          <input
            type="date"
            value={birthdate}
            onChange={(e) => setBirthdate(e.target.value)}
            max={new Date().toISOString().split("T")[0]}
            className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
          />
          {ageLabel && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-mint-500">
              <Baby size={12} /> Current age: {ageLabel}
            </p>
          )}
        </label>

        <div className="mt-4">
          <span className="mb-2 block text-sm font-medium text-stone-700">
            Sex
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(["male", "female", "unspecified"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
                  sex === s
                    ? "bg-peach-100 text-peach-600 ring-2 ring-peach-300"
                    : "bg-cream-50 text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                {s === "unspecified"
                  ? "Skip"
                  : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">
          Allergies
        </h2>
        <p className="mb-4 text-sm text-stone-500">
          We'll warn you about foods that contain these.
        </p>
        <AllergyEditor selected={allergies} onChange={setAllergies} />
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
        <h2 className="mb-1 font-display text-lg font-semibold text-stone-900">
          Dietary restrictions
        </h2>
        <p className="mb-4 text-sm text-stone-500">
          Optional — used for meal suggestions and food filtering.
        </p>
        <DietaryRestrictionEditor selected={diet} onChange={setDiet} />
      </section>

      {/* Sticky save button on mobile */}
      <div className="sticky bottom-20 z-10 md:bottom-4">
        <button
          onClick={save}
          disabled={!canSave || saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-peach-500 py-3.5 font-semibold text-white shadow-lg transition hover:bg-peach-600 disabled:opacity-50"
        >
          {saved ? "Saved!" : saving ? "Saving..." : (
            <>
              <Save size={16} /> Save changes
            </>
          )}
        </button>
      </div>
    </>
  );
}
