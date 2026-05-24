"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Baby, Heart, Users, Gift, Check, Share2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { getUser, saveUser, addBabyProfile } from "@/lib/storage";
import { detectRegion } from "@/lib/region-detect";
import { track } from "@/lib/analytics";
import {
  createInviteToken,
  buildInviteUrl as buildCoParentUrl,
} from "@/lib/share";
import {
  deriveReferralCode,
  buildReferralUrl,
  REWARD_DAYS_PER_REFERRAL,
} from "@/lib/referrals";
import { AllergyEditor } from "@/components/settings/AllergyEditor";
import {
  ageInMonths,
  detectTimezone,
  formatGestationalAge,
  trimesterFor,
} from "@/lib/utils";
import {
  getAgeRange,
  AGE_RANGE_LABELS,
  getGuidelinesForAge,
  WHO_FEEDING_NOTES,
} from "@/lib/nutrients/guidelines";
import {
  getGuidelinesForPregnancy,
  TRIMESTER_LABELS,
  PREGNANCY_NOTES,
} from "@/lib/nutrients/pregnancy-guidelines";
import { gestationalWeeks } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";

type Step = 0 | 1 | 2 | 3 | 4 | 5;
type Mode = "baby" | "pregnancy";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [mode, setMode] = useState<Mode>("pregnancy");

  // Baby fields
  const [babyName, setBabyName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [sex, setSex] = useState<"male" | "female" | "unspecified">("unspecified");
  const [allergies, setAllergies] = useState<string[]>([]);

  // Pregnancy fields
  const [dueDate, setDueDate] = useState("");
  const [lmp, setLmp] = useState("");
  const [pregInput, setPregInput] = useState<"edd" | "lmp">("edd");

  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(false);
  const [ready, setReady] = useState(false);

  const isPregnancy = mode === "pregnancy";

  // Bootstrap auth state: accept either a Supabase session OR a legacy
  // localStorage profile.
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

      if (!local && supaUser) {
        const meta = (supaUser.user_metadata || {}) as {
          full_name?: string;
          name?: string;
        };
        const tz = detectTimezone();
        saveUser({
          email: supaUser.email || "",
          displayName: meta.full_name || meta.name || supaUser.email || "",
          createdAt: new Date().toISOString(),
          planType: "free",
          acceptedDisclaimer: false,
          timezone: tz,
          unitSystem: "imperial",
          babies: [],
          activeBabyId: "",
          // Best-effort region from timezone; user can override in
          // settings if travelling or moved.
          region: detectRegion({}, tz),
        });
      }

      setReady(true);
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [router]);

  // Step navigation — in pregnancy mode, skip the allergies step (3).
  function next() {
    setStep((s) => {
      const candidate = Math.min(5, s + 1) as Step;
      if (isPregnancy && candidate === 3) return 4; // skip allergies
      return candidate;
    });
  }
  function back() {
    setStep((s) => {
      const candidate = Math.max(0, s - 1) as Step;
      if (isPregnancy && candidate === 3) return 2; // skip allergies going back
      return candidate;
    });
  }

  async function finish() {
    const user = getUser();
    if (!user) return;

    saveUser({ ...user, acceptedDisclaimer });

    // Build the profile based on mode. Pregnancy profiles leave birthdate
    // empty and store dueDate or lastMenstrualPeriod; baby profiles store
    // birthdate + sex + allergies.
    const profilePayload = isPregnancy
      ? {
          name: babyName.trim(),
          birthdate: "",
          sex: "unspecified" as const,
          allergies: [] as string[],
          dietaryRestrictions: [] as string[],
          isPregnancy: true,
          ...(pregInput === "edd"
            ? { dueDate }
            : { lastMenstrualPeriod: lmp }),
        }
      : {
          name: babyName.trim(),
          birthdate,
          sex,
          allergies,
          dietaryRestrictions: [] as string[],
        };

    addBabyProfile(profilePayload);

    // Best-effort Supabase sync — never block redirect on this.
    if (supabase) {
      try {
        const supaUser = await getCurrentUser();
        if (supaUser) {
          const insertRow: Record<string, unknown> = {
            user_id: supaUser.id,
            name: babyName.trim(),
            dietary_restrictions: [],
          };
          if (isPregnancy) {
            insertRow.is_pregnancy = true;
            insertRow.birthdate = null;
            insertRow.sex = "unspecified";
            insertRow.allergies = [];
            if (pregInput === "edd" && dueDate) insertRow.due_date = dueDate;
            if (pregInput === "lmp" && lmp) insertRow.last_menstrual_period = lmp;
          } else {
            insertRow.is_pregnancy = false;
            insertRow.birthdate = birthdate;
            insertRow.sex = sex;
            insertRow.allergies = allergies;
          }
          await supabase.from("babies").insert(insertRow);
        }
      } catch (e) {
        console.warn("[onboarding] supabase baby insert failed", e);
      }
    }

    track("onboarding_completed", {
      mode,
      allergy_count: isPregnancy ? 0 : allergies.length,
      ...(isPregnancy ? { pregnancy_input: pregInput } : {}),
    });

    // Advance to the share step instead of going to dashboard. The user
    // can skip from there if they don't want to invite anyone.
    setStep(5);
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream-50">
        <div className="text-stone-500">Loading...</div>
      </main>
    );
  }

  // Visible step dots — pregnancy mode shows 5 (skips allergies), baby shows 6.
  const visibleSteps = isPregnancy ? [0, 1, 2, 4, 5] : [0, 1, 2, 3, 4, 5];

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <Logo size={40} priority />
          <span className="font-display text-lg font-semibold">Nibble</span>
        </div>

        {/* Progress */}
        <div className="mb-8 flex justify-center gap-1.5">
          {visibleSteps.map((i) => (
            <div
              key={i}
              className={`h-1.5 w-10 rounded-full transition-all ${
                i <= step
                  ? isPregnancy
                    ? "bg-lilac-400"
                    : "bg-peach-500"
                  : "bg-stone-200"
              }`}
            />
          ))}
        </div>

        <div className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-stone-100">
          {step === 0 && (
            <ModeSelection mode={mode} setMode={setMode} onNext={next} />
          )}
          {step === 1 && (
            <NameStep
              name={babyName}
              setName={setBabyName}
              isPregnancy={isPregnancy}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 2 && !isPregnancy && (
            <BabyDetails
              birthdate={birthdate}
              setBirthdate={setBirthdate}
              sex={sex}
              setSex={setSex}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 2 && isPregnancy && (
            <PregnancyDetails
              pregInput={pregInput}
              setPregInput={setPregInput}
              dueDate={dueDate}
              setDueDate={setDueDate}
              lmp={lmp}
              setLmp={setLmp}
              onBack={back}
              onNext={next}
            />
          )}
          {step === 3 && !isPregnancy && (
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
              isPregnancy={isPregnancy}
              dueDate={dueDate}
              lmp={lmp}
              onBack={back}
              onFinish={finish}
            />
          )}
          {step === 5 && (
            <InviteStep
              babyName={babyName}
              isPregnancy={isPregnancy}
              onDone={() => router.push("/dashboard")}
            />
          )}
        </div>
      </div>
    </main>
  );
}

// ============================================================
// Step 0: Mode selection (Baby vs Pregnancy)
// ============================================================

function ModeSelection({
  mode,
  setMode,
  onNext,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  onNext: () => void;
}) {
  return (
    <div className="text-center">
      <div className="mb-6 flex justify-center">
        <Logo size={88} priority />
      </div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Welcome to Nibble!
      </h2>
      <p className="mt-2 text-stone-600">
        What are you tracking right now?
      </p>

      <div className="mt-6 grid gap-3">
        <ModeCard
          icon={<Heart size={20} fill="currentColor" />}
          title="A pregnancy"
          subtitle="Trimester-aware nutrient targets · food safety warnings"
          tone="lilac"
          active={mode === "pregnancy"}
          onClick={() => setMode("pregnancy")}
        />
        <ModeCard
          icon={<Baby size={20} />}
          title="A baby or child"
          subtitle="WHO-aligned targets · growth tracking · first foods"
          tone="peach"
          active={mode === "baby"}
          onClick={() => setMode("baby")}
        />
      </div>

      <p className="mt-5 text-xs text-stone-500">
        You can add the other later — Nibble follows you all the way to age 5.
      </p>

      <button
        onClick={onNext}
        className={`mt-6 w-full rounded-full py-3 font-semibold text-white shadow-md transition ${
          mode === "pregnancy"
            ? "bg-lilac-400 hover:bg-lilac-500"
            : "bg-peach-500 hover:bg-peach-600"
        }`}
      >
        Let&apos;s go →
      </button>
    </div>
  );
}

function ModeCard({
  icon,
  title,
  subtitle,
  tone,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  tone: "peach" | "lilac";
  active: boolean;
  onClick: () => void;
}) {
  const activeRing =
    tone === "lilac"
      ? "ring-2 ring-lilac-400 bg-lilac-50"
      : "ring-2 ring-peach-400 bg-peach-50";
  const inactiveRing = "ring-1 ring-stone-200 bg-white hover:bg-stone-50";
  const iconBg =
    tone === "lilac"
      ? active
        ? "bg-lilac-400 text-white"
        : "bg-lilac-100 text-lilac-400"
      : active
        ? "bg-peach-500 text-white"
        : "bg-peach-100 text-peach-600";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-4 rounded-2xl p-4 text-left transition ${
        active ? activeRing : inactiveRing
      }`}
      aria-pressed={active}
    >
      <div
        className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ${iconBg}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-semibold text-stone-900">
          {title}
        </p>
        <p className="text-xs text-stone-500">{subtitle}</p>
      </div>
    </button>
  );
}

// ============================================================
// Step 1: Name
// ============================================================

function NameStep({
  name,
  setName,
  isPregnancy,
  onBack,
  onNext,
}: {
  name: string;
  setName: (v: string) => void;
  isPregnancy: boolean;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        {isPregnancy ? "Pick a name" : "What's your baby's name?"}
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        {isPregnancy
          ? "You can change this anytime — even after baby is born."
          : "We'll use this on the dashboard."}
      </p>
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={isPregnancy ? "Name (You can change later)" : "e.g. Emma"}
        className={`mt-6 w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 focus:outline-none focus:ring-2 ${
          isPregnancy
            ? "focus:border-lilac-300 focus:ring-lilac-200"
            : "focus:border-peach-300 focus:ring-peach-200"
        }`}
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
          className={`flex-1 rounded-full py-3 font-semibold text-white shadow-md transition disabled:opacity-50 ${
            isPregnancy
              ? "bg-lilac-400 hover:bg-lilac-500"
              : "bg-peach-500 hover:bg-peach-600"
          }`}
        >
          Continue →
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Step 2 (baby): Birth details
// ============================================================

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
          className="block w-full appearance-none rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-left text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:m-0"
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

// ============================================================
// Step 2 (pregnancy): EDD / LMP
// ============================================================

function PregnancyDetails({
  pregInput,
  setPregInput,
  dueDate,
  setDueDate,
  lmp,
  setLmp,
  onBack,
  onNext,
}: {
  pregInput: "edd" | "lmp";
  setPregInput: (v: "edd" | "lmp") => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  lmp: string;
  setLmp: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const gestLabel =
    pregInput === "edd" && dueDate
      ? formatGestationalAge({ dueDate })
      : pregInput === "lmp" && lmp
        ? formatGestationalAge({ lmp })
        : "";
  const canContinue = (pregInput === "edd" && dueDate) || (pregInput === "lmp" && lmp);

  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        Pregnancy timing
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        We use this to calculate trimester-specific nutrient targets.
      </p>

      {pregInput === "edd" ? (
        <label className="mt-6 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            Expected due date
          </span>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            min={new Date().toISOString().split("T")[0]}
            max={(() => {
              const d = new Date();
              d.setMonth(d.getMonth() + 10);
              return d.toISOString().split("T")[0];
            })()}
            className="block w-full appearance-none rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-left text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:m-0"
          />
          {gestLabel && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-lilac-500">
              <Heart size={12} fill="currentColor" /> {gestLabel}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setPregInput("lmp");
              setDueDate("");
            }}
            className="mt-2 text-xs font-medium text-lilac-500 hover:text-lilac-600 hover:underline"
          >
            Don&apos;t know your due date yet? Use last menstrual period →
          </button>
        </label>
      ) : (
        <label className="mt-6 block">
          <span className="mb-1 block text-sm font-medium text-stone-700">
            First day of last menstrual period (LMP)
          </span>
          <input
            type="date"
            value={lmp}
            onChange={(e) => setLmp(e.target.value)}
            max={new Date().toISOString().split("T")[0]}
            min={(() => {
              const d = new Date();
              d.setMonth(d.getMonth() - 10);
              return d.toISOString().split("T")[0];
            })()}
            className="block w-full appearance-none rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-left text-stone-900 focus:border-lilac-300 focus:outline-none focus:ring-2 focus:ring-lilac-200 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:m-0"
          />
          {gestLabel && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-lilac-500">
              <Heart size={12} fill="currentColor" /> {gestLabel} · est. due{" "}
              {lmp
                ? (() => {
                    const d = new Date(lmp);
                    d.setDate(d.getDate() + 280);
                    return d.toISOString().slice(0, 10);
                  })()
                : "—"}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setPregInput("edd");
              setLmp("");
            }}
            className="mt-2 text-xs font-medium text-lilac-500 hover:text-lilac-600 hover:underline"
          >
            ← Use expected due date instead
          </button>
        </label>
      )}

      <div className="mt-8 flex gap-3">
        <button
          onClick={onBack}
          className="rounded-full bg-stone-100 px-6 py-3 font-medium text-stone-700 transition hover:bg-stone-200"
        >
          Back
        </button>
        <button
          onClick={onNext}
          disabled={!canContinue}
          className="flex-1 rounded-full bg-lilac-400 py-3 font-semibold text-white shadow-md transition hover:bg-lilac-500 disabled:opacity-50"
        >
          Continue →
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Step 3 (baby only): Allergies
// ============================================================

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
        We&apos;ll warn you about foods that contain these. Optional.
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

// ============================================================
// Step 4: Disclaimer + preview
// ============================================================

function Disclaimer({
  accepted,
  setAccepted,
  babyName,
  birthdate,
  isPregnancy,
  dueDate,
  lmp,
  onBack,
  onFinish,
}: {
  accepted: boolean;
  setAccepted: (v: boolean) => void;
  babyName: string;
  birthdate: string;
  isPregnancy: boolean;
  dueDate: string;
  lmp: string;
  onBack: () => void;
  onFinish: () => void;
}) {
  if (isPregnancy) {
    const weeks = gestationalWeeks({ dueDate, lmp });
    const trimester = trimesterFor({ dueDate, lmp });
    const goals = getGuidelinesForPregnancy(weeks);
    return (
      <div>
        <h2 className="font-display text-2xl font-semibold text-stone-900">
          Quick preview
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Your daily targets (WHO &amp; IOM-aligned).
        </p>

        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-lilac-50 p-3 ring-1 ring-lilac-200">
          <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-lilac-400 px-2 py-0.5 text-[10px] font-bold text-white">
            T{trimester}
          </span>
          <p className="text-xs text-lilac-700">
            {TRIMESTER_LABELS[trimester]}. {PREGNANCY_NOTES[trimester]}
          </p>
        </div>

        <p className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          Energy &amp; macros
        </p>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100 p-3">
          <Stat label="Calories" value={`${goals.calories} kcal`} />
          <Stat label="Protein" value={`${goals.protein}g`} />
          <Stat label="Carbs" value={`${goals.carbs}g`} />
          <Stat label="Fat" value={`${goals.fat}g`} />
        </div>

        <p className="mt-4 mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
          Pregnancy priority nutrients
          <span className="rounded-full bg-lilac-200 px-1.5 py-0.5 text-[9px] font-bold normal-case tracking-normal text-lilac-500">
            WHO/IOM
          </span>
        </p>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100 p-3 sm:grid-cols-3">
          <Stat label="Folate" value={`${goals.folate} mcg`} />
          <Stat label="Iron" value={`${goals.iron} mg`} />
          <Stat label="Calcium" value={`${goals.calcium} mg`} />
          <Stat label="Vit D" value={`${goals.vitaminD} mcg`} />
          <Stat label="Vit B12" value={`${goals.vitaminB12} mcg`} />
          <Stat label="Zinc" value={`${goals.zinc} mg`} />
        </div>

        <label className="mt-6 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-1 h-4 w-4 accent-lilac-400"
          />
          <span className="text-xs text-amber-900">
            I understand Nibble is for tracking and education only and is not
            a substitute for prenatal care. I&apos;ll consult my OB or
            midwife for any health concerns.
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
            className="flex-1 rounded-full bg-lilac-400 py-3 font-semibold text-white shadow-md transition hover:bg-lilac-500 disabled:opacity-50"
          >
            Start tracking →
          </button>
        </div>
      </div>
    );
  }

  // Baby mode (existing)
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

      <div className="mt-4 flex items-start gap-2 rounded-2xl bg-mint-100 p-3 ring-1 ring-mint-200">
        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-mint-300 px-2 py-0.5 text-[10px] font-bold text-white">
          WHO
        </span>
        <p className="text-xs text-mint-500">{WHO_FEEDING_NOTES[range]}</p>
      </div>

      <p className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
        Energy &amp; macros
      </p>
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-cream-100 p-3">
        <Stat label="Calories" value={`${goals.calories} kcal`} />
        <Stat label="Protein" value={`${goals.protein}g`} />
        <Stat label="Carbs" value={`${goals.carbs}g`} />
        <Stat label="Fat" value={`${goals.fat}g`} />
      </div>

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

// ============================================================
// Step 5: Invite co-parent + referral share
// ============================================================
// Shown after the profile is saved. Two cards: invite the other parent
// (so they see the same baby on their device) and refer a friend (both
// get free Pro days). Skippable — the bottom CTA always navigates to
// the dashboard.

function InviteStep({
  babyName,
  isPregnancy,
  onDone,
}: {
  babyName: string;
  isPregnancy: boolean;
  onDone: () => void;
}) {
  const [coParentSent, setCoParentSent] = useState(false);
  const [referralSent, setReferralSent] = useState(false);

  const accent = isPregnancy ? "lilac" : "peach";

  async function shareCoParent() {
    const user = getUser();
    if (!user) return;
    try {
      const token = createInviteToken(user);
      const url = buildCoParentUrl(token);
      const subject = isPregnancy
        ? `Help me track our pregnancy on Nibble`
        : `Help me track ${babyName || "our baby"}'s nutrition on Nibble`;
      const text = isPregnancy
        ? `I'm using Nibble to track our pregnancy nutrition. Join me so we can both log meals and see what nutrients we're getting:`
        : `I'm using Nibble to track ${babyName || "our baby"}'s nutrition. Join me so we both see the same meals + growth:`;

      if (navigator.share) {
        await navigator.share({ title: subject, text: `${text}\n${url}`, url });
      } else {
        await navigator.clipboard.writeText(url);
      }
      setCoParentSent(true);
      track("onboarding_completed", {
        mode: isPregnancy ? "pregnancy" : "baby",
        share_action: "co_parent",
      });
    } catch {
      // User cancelled the share sheet — no-op.
    }
  }

  async function shareReferral() {
    const user = getUser();
    if (!user) return;
    try {
      const code = user.referralCode ?? deriveReferralCode(user.email);
      const url = buildReferralUrl(code);
      const inviterName = user.displayName ?? user.email.split("@")[0];
      const text = `${inviterName} invited you to Nibble — the AI nutrition tracker for pregnancy and baby. Sign up and we both get ${REWARD_DAYS_PER_REFERRAL} days of Pro free:`;

      if (navigator.share) {
        await navigator.share({
          title: "Try Nibble — free Pro for both of us 🎁",
          text: `${text}\n${url}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
      }
      setReferralSent(true);
      track("onboarding_completed", {
        mode: isPregnancy ? "pregnancy" : "baby",
        share_action: "referral",
      });
    } catch {
      // User cancelled the share sheet — no-op.
    }
  }

  return (
    <div>
      <h2 className="font-display text-2xl font-semibold text-stone-900">
        One last thing
      </h2>
      <p className="mt-1 text-sm text-stone-500">
        Nibble works better together. Both are optional — skip if you&apos;d
        rather come back later.
      </p>

      {/* Co-parent invite */}
      <ShareInviteCard
        icon={<Users size={18} />}
        title={isPregnancy ? "Invite your partner" : "Invite your co-parent"}
        body={
          isPregnancy
            ? "Share pregnancy tracking so they see the same meals, nutrient targets, and weekly progress."
            : `Share ${babyName || "your baby"}'s record so the other parent (or grandparent, sitter) sees the same meals and growth.`
        }
        cta={coParentSent ? "Link sent ✓" : "Send invite link"}
        done={coParentSent}
        onClick={shareCoParent}
        accent={accent}
        tone="primary"
      />

      {/* Referral */}
      <ShareInviteCard
        icon={<Gift size={18} />}
        title={`Refer a friend — both get ${REWARD_DAYS_PER_REFERRAL} days of Pro`}
        body="Send your invite link to another expecting parent. When they sign up, you both unlock a month of Pro features free."
        cta={referralSent ? "Shared ✓" : "Get my referral link"}
        done={referralSent}
        onClick={shareReferral}
        accent={accent}
        tone="secondary"
      />

      <button
        onClick={onDone}
        className={`mt-8 w-full rounded-full py-3 font-semibold text-white shadow-md transition ${
          isPregnancy
            ? "bg-lilac-400 hover:bg-lilac-500"
            : "bg-peach-500 hover:bg-peach-600"
        }`}
      >
        {coParentSent || referralSent ? "Continue to dashboard →" : "Skip for now"}
      </button>

      <p className="mt-3 text-center text-xs text-stone-500">
        You can always share later from{" "}
        <span className="font-medium">Settings → Sharing & referrals</span>.
      </p>
    </div>
  );
}

function ShareInviteCard({
  icon,
  title,
  body,
  cta,
  done,
  onClick,
  accent,
  tone,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  cta: string;
  done: boolean;
  onClick: () => void;
  accent: "peach" | "lilac";
  tone: "primary" | "secondary";
}) {
  const ringClass = done
    ? accent === "lilac"
      ? "ring-2 ring-lilac-300 bg-lilac-50"
      : "ring-2 ring-peach-300 bg-peach-50"
    : "ring-1 ring-stone-200 bg-white";
  const iconBg =
    tone === "primary"
      ? accent === "lilac"
        ? "bg-lilac-400 text-white"
        : "bg-peach-500 text-white"
      : "bg-mint-300 text-white";
  const btnClass =
    tone === "primary"
      ? accent === "lilac"
        ? "bg-lilac-400 hover:bg-lilac-500"
        : "bg-peach-500 hover:bg-peach-600"
      : "bg-mint-300 hover:bg-mint-500";

  return (
    <div className={`mt-5 rounded-2xl p-4 transition ${ringClass}`}>
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${iconBg}`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-semibold text-stone-900">
            {title}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-stone-600">
            {body}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onClick}
        disabled={done}
        className={`mt-3 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-90 ${btnClass}`}
      >
        {done ? <Check size={14} /> : <Share2 size={14} />}
        {cta}
      </button>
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
