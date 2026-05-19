"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Heart, Users, Check, AlertTriangle } from "lucide-react";
import { decodeInviteToken, type InvitePayload } from "@/lib/share";
import { getUser, saveUser } from "@/lib/storage";
import { detectTimezone, formatBabyAge, ageInMonths } from "@/lib/utils";
import { allergenLabel } from "@/lib/constants";
import {
  AGE_RANGE_LABELS,
  getAgeRange,
  getGuidelinesForAge,
} from "@/lib/nutrients/guidelines";

export default function JoinPage() {
  return (
    <Suspense fallback={<LoadingShell />}>
      <JoinForm />
    </Suspense>
  );
}

function LoadingShell() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream-50">
      <div className="text-stone-500">Loading invite...</div>
    </main>
  );
}

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("d");

  const [payload, setPayload] = useState<InvitePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hasExistingUser, setHasExistingUser] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("This invite link is missing data. Ask the sender to resend it.");
      return;
    }
    const decoded = decodeInviteToken(token);
    if (!decoded) {
      setError("This invite link is invalid or expired.");
      return;
    }
    setPayload(decoded);
    setHasExistingUser(!!getUser());
  }, [token]);

  function accept() {
    if (!payload) return;
    if (!name.trim() || !email.trim()) return;

    // Adopt the invited baby into the new user's profiles array.
    // Preserve the original profile id so co-parents share the same record
    // identity (important if/when Supabase sync ties to it).
    const sharedBaby = { ...payload.baby };
    saveUser({
      email: email.trim(),
      displayName: name.trim(),
      createdAt: new Date().toISOString(),
      planType: payload.planType, // inherit Pro/Free from inviter
      acceptedDisclaimer: true, // shown on this page
      timezone: detectTimezone() || payload.timezone,
      unitSystem: payload.unitSystem,
      babies: [sharedBaby],
      activeBabyId: sharedBaby.id,
      customGoals: payload.customGoals,
    });
    router.push("/dashboard");
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-cream-50 px-6 py-12">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-stone-100">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <AlertTriangle size={26} />
          </div>
          <h1 className="font-display text-xl font-semibold text-stone-900">
            Can't open this invite
          </h1>
          <p className="mt-2 text-sm text-stone-600">{error}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-full bg-peach-500 px-5 py-2.5 text-sm font-semibold text-white"
          >
            Go to Nibble
          </Link>
        </div>
      </main>
    );
  }

  if (!payload) {
    return <LoadingShell />;
  }

  const months = payload.baby.birthdate
    ? ageInMonths(payload.baby.birthdate)
    : 0;
  const goals = getGuidelinesForAge(months, payload.customGoals);

  return (
    <main className="min-h-screen bg-gradient-to-b from-cream-50 via-peach-50 to-cream-50 px-6 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-peach-500 text-white">
            <Heart size={18} fill="currentColor" />
          </div>
          <span className="font-display text-lg font-semibold">Nibble</span>
        </div>

        <div className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-stone-100">
          {/* Invite banner */}
          <div className="mb-5 flex items-start gap-3 rounded-2xl bg-sky-100 p-4">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-sky-200 text-sky-500">
              <Users size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-500">
                You're invited
              </p>
              <p className="mt-0.5 text-sm text-stone-800">
                <strong>{payload.inviterName}</strong> invited you to
                co-parent{" "}
                <strong>{payload.baby.name || "their baby"}</strong>'s
                nutrition on Nibble.
              </p>
            </div>
          </div>

          {/* Baby profile preview */}
          <div className="mb-5 rounded-2xl bg-cream-50 p-4 ring-1 ring-stone-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Baby profile
            </p>
            <p className="mt-1 font-display text-xl font-semibold text-stone-900">
              {payload.baby.name || "Unnamed baby"}
            </p>
            {payload.baby.birthdate && (
              <p className="text-sm text-stone-600">
                {formatBabyAge(payload.baby.birthdate)} •{" "}
                {AGE_RANGE_LABELS[getAgeRange(months)]}
              </p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Stat label="Cal target" value={`${goals.calories}`} unit="kcal" />
              <Stat label="Protein" value={`${goals.protein}`} unit="g" />
              <Stat label="Iron" value={`${goals.iron}`} unit="mg" />
            </div>
            {payload.baby.allergies.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {payload.baby.allergies.map((a) => (
                  <span
                    key={a}
                    className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700"
                  >
                    ⚠ {allergenLabel(a)}
                  </span>
                ))}
              </div>
            )}
          </div>

          {payload.planType === "pro" && (
            <div className="mb-5 flex items-center gap-2 rounded-2xl bg-peach-100 p-3 text-sm text-peach-700">
              <Check size={16} />
              <span>
                You'll inherit <strong>Nibble Pro</strong> from{" "}
                {payload.inviterName}
              </span>
            </div>
          )}

          {hasExistingUser && (
            <div className="mb-4 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
              <strong>Heads up:</strong> Accepting this invite will replace your
              current Nibble profile on this device.
            </div>
          )}

          {/* Your info */}
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-stone-700">
              Your name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jamie"
              className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
          </label>
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-medium text-stone-700">
              Your email
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-stone-200 bg-cream-50 px-4 py-3 text-stone-900 placeholder:text-stone-400 focus:border-peach-300 focus:outline-none focus:ring-2 focus:ring-peach-200"
            />
          </label>

          <button
            onClick={accept}
            disabled={!name.trim() || !email.trim()}
            className="mt-6 w-full rounded-full bg-peach-500 py-3 font-semibold text-white shadow-md transition hover:bg-peach-600 disabled:opacity-50"
          >
            Accept invite & start tracking →
          </button>

          <p className="mt-4 text-center text-[11px] text-stone-500">
            By accepting, you agree to our{" "}
            <Link href="/terms" className="underline">
              Terms
            </Link>
            ,{" "}
            <Link href="/privacy" className="underline">
              Privacy Policy
            </Link>{" "}
            and the{" "}
            <Link href="/disclaimer" className="underline">
              Medical Disclaimer
            </Link>
            .
          </p>
        </div>
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-stone-500">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-stone-900">
        {value}
        <span className="ml-0.5 text-[10px] font-normal text-stone-500">
          {unit}
        </span>
      </p>
    </div>
  );
}
