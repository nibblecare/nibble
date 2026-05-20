"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Sparkles, AlertTriangle, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PhotoInput, type PhotoInputHandle } from "@/components/PhotoPicker";
import { PortionEditor } from "@/components/PortionEditor";
import { NutritionBreakdown } from "@/components/NutritionBreakdown";
import { PregnancyFoodWarning } from "@/components/PregnancyFoodWarning";
import { getPregnancyWarnings } from "@/lib/nutrients/pregnancy-safety";
import { hasPregnancyData } from "@/lib/types";
import { useUser, useActiveBaby, useUsage } from "@/lib/hooks";
import { incrementUsage, addFood } from "@/lib/storage";
import { FREE_SCAN_LIMIT } from "@/lib/constants";
import {
  generateId,
  todayISO,
  nowTimeHHMM,
  isoForTimeToday,
} from "@/lib/utils";
import { CURATED_FOODS } from "@/lib/curated-foods/data";
import { emptyTotals } from "@/lib/nutrients/guidelines";
import { compressImageDataUrl } from "@/lib/image";
import type { FoodSearchResult, NutrientTotals } from "@/lib/types";

export default function SnapPage() {
  return (
    <AppShell>
      <SnapContent />
    </AppShell>
  );
}

type Phase = "pick" | "analyzing" | "result" | "not-identified";

interface IdentifiedFood {
  foodName: string;
  brand?: string | null;
  portionGrams: number;
  portionLabel: string;
  confidence: "high" | "medium" | "low";
  nutritionPer100g: NutrientTotals;
  allergenTags: string[];
  /** "label" = read from package label (most accurate). "estimate" = AI guess. "demo" = mocked. */
  origin: "label" | "estimate" | "demo";
}

function SnapContent() {
  const activeBaby = useActiveBaby();
  const router = useRouter();
  const user = useUser();
  const usage = useUsage();

  const [phase, setPhase] = useState<Phase>("pick");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [result, setResult] = useState<IdentifiedFood | null>(null);
  const [portionGrams, setPortionGrams] = useState(0);
  const [loggedTime, setLoggedTime] = useState(nowTimeHHMM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const photoInputRef = useRef<PhotoInputHandle>(null);

  // If we were navigated here with a photo waiting in sessionStorage (e.g.
  // from the dashboard's Snap & Scan button), process it immediately and
  // skip the "Take a photo" pick view.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const pending = sessionStorage.getItem("nibble:pending-snap-photo");
    if (!pending) return;
    sessionStorage.removeItem("nibble:pending-snap-photo");
    void onPhoto(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return null;

  const isFree = user.planType === "free";
  const remaining = FREE_SCAN_LIMIT - usage.scans;
  const limitReached = isFree && remaining <= 0;

  function reset() {
    setPhase("pick");
    setPhotoUrl(null);
    setResult(null);
    setPortionGrams(0);
    setLoggedTime(nowTimeHHMM());
    setErrorMsg(null);
  }

  function fallbackToDemo() {
    const candidates = CURATED_FOODS.filter((f) =>
      [
        "puree-banana",
        "puree-sweet-potato",
        "puree-avocado",
        "puree-carrot",
        "puree-apple",
      ].includes(f.id),
    );
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setResult({
      foodName: pick.name,
      brand: pick.brand ?? null,
      portionGrams: pick.defaultPortionGrams,
      portionLabel: pick.defaultPortionLabel,
      confidence: "low",
      nutritionPer100g: pick.nutritionPer100g,
      allergenTags: pick.allergenTags,
      origin: "demo",
    });
    setPortionGrams(pick.defaultPortionGrams);
    incrementUsage("scans");
    setPhase("result");
  }

  async function onPhoto(dataUrl: string) {
    if (limitReached) return;
    setPhotoUrl(dataUrl);
    setPhase("analyzing");
    setErrorMsg(null);

    try {
      const res = await fetch("/api/food/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const data = (await res.json()) as
        | {
            ok: true;
            food: {
              name: string;
              brand: string;
              source: "label" | "estimate";
              portionGrams: number;
              portionLabel: string;
              confidence: "high" | "medium" | "low";
              nutritionPer100g: NutrientTotals;
              allergenTags: string[];
              minAgeMonths: number;
            };
          }
        | { ok: false; error: string; confidence?: "high" | "medium" | "low" };

      if (res.status === 503 && !data.ok && data.error === "not_configured") {
        fallbackToDemo();
        return;
      }

      if (!data.ok) {
        if (data.error === "not_identified") {
          setPhase("not-identified");
          setErrorMsg(
            "We couldn't identify the food in that photo. Try a clearer, well-lit shot.",
          );
        } else {
          setErrorMsg(
            "Something went wrong analyzing the photo. Please try again.",
          );
          setPhase("not-identified");
        }
        return;
      }

      // Real AI identification — map API shape into IdentifiedFood
      setResult({
        foodName: data.food.name,
        brand: data.food.brand || null,
        portionGrams: data.food.portionGrams,
        portionLabel: data.food.portionLabel,
        confidence: data.food.confidence,
        nutritionPer100g: data.food.nutritionPer100g,
        allergenTags: data.food.allergenTags,
        origin: data.food.source,
      });
      setPortionGrams(data.food.portionGrams);
      incrementUsage("scans");
      setPhase("result");
    } catch {
      // Network error → demo fallback
      fallbackToDemo();
    }
  }

  function nutritionFromResult(grams: number = portionGrams): NutrientTotals {
    if (!result) return emptyTotals();
    const factor = grams / 100;
    const out = emptyTotals();
    for (const k of Object.keys(out) as (keyof NutrientTotals)[]) {
      out[k] = (result.nutritionPer100g[k] ?? 0) * factor;
    }
    return out;
  }

  const [saving, setSaving] = useState(false);

  async function confirm() {
    if (!result || !photoUrl || saving) return;
    setSaving(true);
    const pct = Math.round((portionGrams / result.portionGrams) * 100);
    const portionLabel =
      portionGrams === result.portionGrams
        ? result.portionLabel
        : `${portionGrams}g (${pct}% of ${result.portionLabel})`;

    // Compress the photo before storing it in localStorage. Camera photos can
    // be 3-6MB; compressed thumbs are ~50KB so dozens of meals fit comfortably.
    let thumbnail: string | undefined;
    try {
      thumbnail = await compressImageDataUrl(photoUrl, 600, 0.72);
    } catch {
      // If compression fails, skip the thumbnail rather than blow the quota
      thumbnail = undefined;
    }

    if (!activeBaby) return; // can't log without an active profile
    const ok = addFood({
      id: generateId(),
      babyId: activeBaby.id,
      date: todayISO(),
      loggedAt: isoForTimeToday(loggedTime),
      name: result.foodName,
      brand: result.brand ?? undefined,
      source: "snap-scan",
      imageUrl: thumbnail,
      portionGrams,
      portionLabel,
      nutrition: nutritionFromResult(portionGrams),
      allergenTags: result.allergenTags,
    });

    if (!ok) {
      // Retry without the thumbnail (saves ~50KB) — usually enough to fit
      const retryOk = addFood({
        id: generateId(),
        babyId: activeBaby.id,
        date: todayISO(),
        loggedAt: isoForTimeToday(loggedTime),
        name: result.foodName,
        brand: result.brand ?? undefined,
        source: "snap-scan",
        portionGrams,
        portionLabel,
        nutrition: nutritionFromResult(portionGrams),
        allergenTags: result.allergenTags,
      });
      if (!retryOk) {
        setSaving(false);
        setErrorMsg(
          "Couldn't save — your device storage is full. Delete some old meals first.",
        );
        return;
      }
    }

    router.push("/dashboard");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-stone-900">
          Snap & Scan
        </h1>
        <Link href="/log" className="text-sm text-stone-600 hover:text-stone-900">
          ← Back
        </Link>
      </div>

      {/* Free-tier limit badge */}
      {isFree && (
        <div
          className={`rounded-2xl p-4 text-sm ${
            limitReached
              ? "bg-amber-100 text-amber-900"
              : "bg-mint-100 text-mint-500"
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <Sparkles size={16} />
            {limitReached ? (
              <span>You've used all {FREE_SCAN_LIMIT} daily scans</span>
            ) : (
              <span>
                {remaining} of {FREE_SCAN_LIMIT} free scans remaining today
              </span>
            )}
          </div>
          {limitReached && (
            <Link
              href="/settings"
              className="mt-2 inline-block rounded-full bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Upgrade for unlimited
            </Link>
          )}
        </div>
      )}

      {/* === Pick photo === */}
      {phase === "pick" && (
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <button
            type="button"
            disabled={limitReached}
            onClick={() => photoInputRef.current?.open()}
            className="group block w-full overflow-hidden rounded-2xl bg-gradient-to-br from-mint-100 via-cream-100 to-peach-100 text-left transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <div className="flex aspect-square flex-col items-center justify-center p-6 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-mint-200 text-mint-500 transition group-hover:scale-105">
                <Camera size={28} />
              </div>
              <p className="font-display text-lg font-semibold text-stone-900">
                {limitReached
                  ? "Daily limit reached"
                  : "Take a photo of the meal"}
              </p>
              <p className="mt-1 max-w-xs text-sm text-stone-600">
                {limitReached
                  ? "Upgrade to Pro for unlimited Snap & Scans."
                  : "Tap here to use your camera or photo library. Our AI identifies the food and logs the nutrients."}
              </p>
            </div>
          </button>

          <p className="mt-3 flex items-start gap-2 text-xs text-stone-500">
            <AlertTriangle size={12} className="mt-0.5 flex-shrink-0" /> AI
            estimates may not be exact. Verify portion size and edit if needed.
          </p>
        </div>
      )}

      <PhotoInput ref={photoInputRef} onPhoto={onPhoto} />

      {/* === Analyzing === */}
      {phase === "analyzing" && photoUrl && (
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt="Your meal"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="rounded-2xl bg-white/95 px-5 py-3 text-center shadow-xl">
                <div className="mx-auto mb-2 h-10 w-10 animate-pulse-soft rounded-full bg-mint-300" />
                <p className="font-display text-sm font-semibold text-stone-900">
                  Analyzing photo…
                </p>
                <p className="mt-0.5 text-xs text-stone-500">
                  Identifying food & portion
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === Not identified === */}
      {phase === "not-identified" && photoUrl && (
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <div className="mb-4 aspect-video overflow-hidden rounded-2xl bg-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt="Photo"
              className="h-full w-full object-cover opacity-70"
            />
          </div>
          <h2 className="font-display text-xl font-semibold text-stone-900">
            Couldn't identify the food
          </h2>
          <p className="mt-2 text-sm text-stone-600">
            {errorMsg ?? "Try a clearer, well-lit photo with the food in focus."}
          </p>
          <div className="mt-5 flex gap-3">
            <button
              onClick={reset}
              className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600"
            >
              <span className="inline-flex items-center gap-2">
                <RotateCcw size={14} /> Try again
              </span>
            </button>
            <Link
              href="/log"
              className="flex-1 rounded-full bg-stone-100 py-3 text-center font-medium text-stone-700"
            >
              Search manually
            </Link>
          </div>
        </div>
      )}

      {/* === Result === */}
      {phase === "result" && result && photoUrl && (
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-100">
          <div className="aspect-video overflow-hidden rounded-2xl bg-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt="Your meal"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {result.origin === "label" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-mint-400 px-3 py-1 text-xs font-semibold text-white">
                  ✓ Read from package label
                </span>
              ) : result.origin === "estimate" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-500">
                  <Sparkles size={12} /> AI estimate
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                  <Sparkles size={12} /> Demo mode
                </span>
              )}
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-600">
                {result.confidence} confidence
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-stone-900">
              {result.foodName}
            </h2>
            {result.brand && (
              <p className="text-sm text-stone-500">{result.brand}</p>
            )}
            {result.origin === "label" && (
              <p className="mt-2 text-xs text-stone-500">
                Values read directly from the manufacturer's nutrition panel — the
                most accurate source.
              </p>
            )}
          </div>

          {result.origin === "demo" && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <AlertTriangle
                size={14}
                className="mt-0.5 flex-shrink-0 text-amber-600"
              />
              <p className="text-xs text-amber-900">
                AI vision is not configured — this is a random demo result.
              </p>
            </div>
          )}

          {/* Portion editor — lets parent adjust based on what baby actually ate */}
          <div className="mt-4">
            <PortionEditor
              defaultGrams={result.portionGrams}
              defaultLabel={result.portionLabel}
              valueGrams={portionGrams}
              onChange={setPortionGrams}
            />
          </div>

          {/* Pregnancy food-safety warnings (warn-only; never blocks save) */}
          {hasPregnancyData(activeBaby) && (() => {
            const warnings = getPregnancyWarnings(result.foodName);
            return warnings.length > 0 ? (
              <div className="mt-3">
                <PregnancyFoodWarning warnings={warnings} />
              </div>
            ) : null;
          })()}

          {/* Full nutrition breakdown */}
          <div className="mt-3">
            <NutritionBreakdown
              nutritionPer100g={result.nutritionPer100g}
              portionGrams={portionGrams}
            />
          </div>

          {/* Time eaten */}
          <label className="mt-4 block">
            <span className="mb-1 block text-sm font-medium text-stone-700">
              Time eaten
            </span>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={loggedTime}
                onChange={(e) => setLoggedTime(e.target.value)}
                className="rounded-xl border border-stone-200 bg-cream-50 px-3 py-2 text-stone-900 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
              />
              <button
                type="button"
                onClick={() => setLoggedTime(nowTimeHHMM())}
                className="ml-auto text-xs font-medium text-peach-600"
              >
                Now
              </button>
            </div>
          </label>

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 ring-1 ring-red-200">
              <AlertTriangle
                size={14}
                className="mt-0.5 flex-shrink-0 text-red-600"
              />
              <p className="text-xs text-red-700">{errorMsg}</p>
            </div>
          )}

          <div className="mt-5 flex gap-3">
            <button
              onClick={reset}
              disabled={saving}
              className="flex items-center gap-2 rounded-full bg-stone-100 px-5 py-3 font-medium text-stone-700 disabled:opacity-50"
            >
              <RotateCcw size={14} /> Retry
            </button>
            <button
              onClick={confirm}
              disabled={saving}
              className="flex-1 rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Add to today"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

