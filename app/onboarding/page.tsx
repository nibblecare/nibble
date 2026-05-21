"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { getUser, saveUser, addBabyProfile } from "@/lib/storage";
import { track } from "@/lib/analytics";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import { ageInMonths, detectTimezone } from "@/lib/utils";
import {
  getAgeRange,
  AGE_RANGE_LABELS,
  getGuidelinesForAge,
  WHO_FEEDING_NOTES,
} from "@/lib/nutrients/guidelines";
import { getCurrentUser } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";

type Step = 0 | 1 | 2 | 3 | 4;

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [babyName, setBabyName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "unspecified">("unspecified");
  const [allergies, setAllergies] = useState<string[]>([]);
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(false);
  const [ready, setReady] = useState(false);

  // Bootstrap auth state: accept either a Supabase session OR a legacy
  // localStorage profile. If Supabase has a session but localStorage is
  // empty, seed a minimal local user so the rest of the app works.
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const local = getUser();
      const supaUser = await getCurrentUser().catch(() => null);

      if (cancelled) return;

      if (!local && !supaUser) {
        router.replace("/signup");
        return;
      }

      // Seed localStorage from Supabase session if missing.
      if (!local && supaUser) {
        const meta = (supaUser.user_metadata || {}) as {
          full_name?: string;
          name?: string;
        };
        saveUser({
          email: supaUser.email || "",
          displayName: meta.full_name || meta.name || supaUser.email || "",
          createdAt: new Date().toISOString(),
          planType: "free",
          acceptedDisclaimer: false,
          timezone: detectTimezone(),
          unitSystem: "imperial",
          // Empty profiles array — onboarding's finish() will populate it
          // by calling addBabyProfile() once the user fills the form.
          babies: [],
          activeBabyId: "",
        });
      }

      setReady(true);
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [router]);

  function next() {
    setStep((s) => Math.min(4, s + 1) as Step);
  }
  function back() {
    setStep((s) => Math.max(0, s - 1) as Step);
  }

  async function finish() {
    const user = getUser();
    if (!user) return;

    // 1. Persist the disclaimer flag.
    saveUser({ ...user, acceptedDisclaimer });

    // 2. Create the user's first profile (adds to babies[] + sets active).
    addBabyProfile({
      name: babyName.trim(),
      birthdate,
      sex,
      allergies,
      dietaryRestrictions: [],
    });

    // 2. If Supabase is configured and the user is signed in, persist
    //    the baby row server-side too. We don't block the redirect on
    //    this — failure shouldn't trap the user on onboarding.
    if (supabase) {
      try {
        const supaUser = await getCurrentUser();
        if (supaUser) {
          await supabase.from("babies").insert({
            user_id: supaUser.id,
            name: babyName.trim(),
            birthdate,
            sex,
            allergies,
            dietary_restrictions: [],
          });
        }
      } catch (e) {
        console.warn("[onboarding] supabase baby insert failed", e);
      }
    }

    track("onboarding_completed", { allergy_count: allergies.length });
    router.push("/dashboard");
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream-50">
        <div className="text-stone-500">Loading...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-peach-500 text-white">
            <Heart size={18} fill="currentColor" />
          </div>
          <span className="font-display text-lg font-semibold">Nibble</span>
        </div>

        {/* Progress */}
        <div className="mb-8 flex justify-center gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className={`h-1.5 w-10 rounded-full transition-all ${
                i <= step ? "bg-peach-500" : "bg-stone-200"
              }`}
            />
          ))}
        </div>

        <div className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-stone-100">
          {step === 0 && (
            <Welcome onNext={next} />
          )}
          {step === 1 && (
            <BabyName
              name={babyName}
              setName={setBabyName}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 2 && (
            <BabyDetails
              birthdate={birthdate}
              setBirthdate={setBirthdate}
              sex={sex}
              setSex={setSex}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 3 && (
            <Allergies
              selected={allergies}
              setSelected={setAllergies}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 4 && (
            <Disclaimer
              accepted={acceptedDisclaimer}
              setAccepted={setAcceptedDisclaimer}
              babyName={babyName}
              birthdate={birthdate}
              onBack={back}
              onFinish={finish}
            />
          )}
        </div>
      </div>
    </main>
  );
}

function Welcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="text-center">
      <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-peach-100 text-peach-600">
        <Heart size={36} fill="currentColor" />
      </div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Welcome to Nibble!
      </h2>
      <p className="mt-3 text-stone-600">
        Let's set up your baby's profile so we can give you personalized
        nutrition guidance. Takes about a minute.
      </p>
      <button
        onClick={onNext}
        className="mt-8 w-full rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600"
      >
        Let's go →
      </button>
    </div>
  );
}

function BabyName({
  name,
  setName,
  onBack,
  onNext,
}: {
  name: string;
  setName: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        What's your baby's name?
      </h2>
      <p className="mt-1 text-sm text-stone-500">We'll use this on the dashboard.</p>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Emma"
        className="mt-6 w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
      />
      <div className="mt-8 flex gap-3">
        <button
          onClick={onBack}
          className="rounded-full bg-stone-100 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!name.trim()}
          className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
        >
          Continue →
        </button>
      </div>
    </div>
  );
}

function BabyDetails({
  birthdate,
  setBirthdate,
  sex,
  setSex,
  onBack,
  onNext,
}: {
  birthdate: string;
  setBirthdate: (v: string) => void;
  sex: "male" | "female" | "unspecified";
  setSex: (v: "male" | "female" | "unspecified") => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const ageMonths = birthdate ? ageInMonths(birthdate) : 0;
  const range = birthdate ? getAgeRange(ageMonths) : null;

  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Birth details
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        We use age to set nutrient targets.
      </p>

      <label className="mt-6 block">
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
        {range && (
          <p className="mt-1 text-xs text-mint-500">
            Age range: {AGE_RANGE_LABELS[range]}
          </p>
        )}
      </label>

      <div className="mt-5">
        <span className="mb-2 block text-sm font-medium text-stone-700">
          Sex (used for growth percentiles)
        </span>
        <div className="grid grid-cols-3 gap-2">
          {(["male", "female", "unspecified"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSex(s)}
              className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
                sex === s
                  ? "bg-peach-100 text-peach-600 ring-2 ring-peach-300"
                  : "bg-cream-50 text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              {s === "unspecified" ? "Skip" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 flex gap-3">
        <button
          onClick={onBack}
          className="rounded-full bg-stone-100 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!birthdate}
          className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
        >
          Continue →
        </button>
      </div>
    </div>
  );
}

function Allergies({
  selected,
  setSelected,
  onBack,
  onNext,
}: {
  selected: string[];
  setSelected: (v: string[]) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Any known allergies?
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        We'll warn you about foods that contain these. Optional.
      </p>

      <div className="mt-6">
        <AllergyEditor selected={selected} onChange={setSelected} />
      </div>

      <div className="mt-8 flex gap-3">
        <button
          onClick={onBack}
          className="rounded-full bg-stone-100 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
        >
          Back
        </button>
        <button
          onClick={onNext}
          className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600"
        >
          Continue →
        </button>
      </div>
    </div>
  );
}

function Disclaimer({
  accepted,
  setAccepted,
  babyName,
  birthdate,
  onBack,
  onFinish,
}: {
  accepted: boolean;
  setAccepted: (v: boolean) => void;
  babyName: string;
  birthdate: string;
  onBack: () => void;
  onFinish: () => void;
}) {
  const months = birthdate ? ageInMonths(birthdate) : 0;
  const goals = getGuidelinesForAge(months);
  const range = getAgeRange(months);

  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Quick preview
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        Daily targets for {babyName || "your baby"} (WHO-aligned).
      </p>

      {/* WHO feeding note */}
      <div className="mt-4 flex items-start gap-2 rounded-2xl bg-mint-100 p-3 ring-1 ring-mint-200">
        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-mint-300 px-2 py-0.5 text-[10px] font-bold text-white">
          WHO
        </span>
        <p className="text-xs text-mint-500">{WHO_FEEDING_NOTES[range]}</p>
      </div>

      {/* Macros */}
      <p className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
        Energy & macros
      </p>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100 p-3">
        <Stat label="Calories" value={`${goals.calories} kcal`} />
        <Stat label="Protein" value={`${goals.protein}g`} />
        <Stat label="Carbs" value={`${goals.carbs}g`} />
        <Stat label="Fat" value={`${goals.fat}g`} />
      </div>

      {/* WHO priority micros */}
      <p className="mt-4 mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
        WHO priority nutrients
        <span className="rounded-full bg-mint-200 px-1.5 py-0.5 text-[9px] font-bold normal-case tracking-normal text-mint-500">
          problem nutrients
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100 p-3 sm:grid-cols-3">
        <Stat label="Iron" value={`${goals.iron} mg`} />
        <Stat label="Zinc" value={`${goals.zinc} mg`} />
        <Stat label="Calcium" value={`${goals.calcium} mg`} />
        <Stat label="Vit A" value={`${goals.vitaminA} mcg`} />
        <Stat label="Vit B6" value={`${goals.vitaminB6} mg`} />
        <Stat label="Riboflavin" value={`${goals.riboflavin} mg`} />
        <Stat label="Folate" value={`${goals.folate} mcg`} />
      </div>

      <label className="mt-6 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-1 h-4 w-4 accent-peach-500"
        />
        <span className="text-xs text-amber-900">
          I understand Nibble is for tracking only and does not provide medical
          advice. I will consult my pediatrician for any health concerns.
        </span>
      </label>

      <div className="mt-6 flex gap-3">
        <button
          onClick={onBack}
          className="rounded-full bg-stone-100 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
        >
          Back
        </button>
        <button
          onClick={onFinish}
          disabled={!accepted}
          className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
        >
          Start tracking →
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-stone-500">{label}</p>
      <p className="text-lg font-semibold text-stone-900">{value}</p>
    </div>
  );
}
