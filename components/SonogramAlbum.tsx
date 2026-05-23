"use client";

/**
 * Pregnancy-mode replacement for the Growth tab.
 *
 * Two things on this screen:
 *   1. Album of all sonogram scans (thumbnails, newest first)
 *   2. "Upload sonogram" CTA — snap a picture, AI extracts measurements,
 *      we save image + structured row in Supabase.
 *
 * Tapping a thumbnail opens the detail panel: full image + AI summary +
 * a tiny trajectory chart when ≥2 scans exist.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, Loader2, Heart, Trash2, X } from "lucide-react";
import { ProfileSwitcher } from "@/components/ProfileSwitcher";
import { compressImageDataUrl } from "@/lib/image";
import {
  extractSonogram,
  saveSonogram,
  listSonograms,
  deleteSonogram,
  signSonogramUrl,
  statusFor,
  type SonogramRow,
  type MeasurementStatus,
} from "@/lib/sonogram";
import {
  formatGestationalAge,
  gestationalWeeks,
} from "@/lib/utils";
import type { BabyProfile } from "@/lib/types";
import { getCurrentUser } from "@/lib/auth";

export function SonogramAlbum({ baby }: { baby: BabyProfile }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [rows, setRows] = useState<SonogramRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<SonogramRow | null>(null);

  // Bootstrap auth + initial list
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const supaUser = await getCurrentUser().catch(() => null);
      if (cancelled) return;
      if (!supaUser) {
        setLoading(false);
        return;
      }
      setAuthUserId(supaUser.id);
      const data = await listSonograms(baby.id);
      if (!cancelled) {
        setRows(data);
        setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [baby.id]);

  async function handleFile(file: File) {
    if (!authUserId) {
      setError("Please sign in again to upload");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      // Compress to a reasonable size — sonograms have lots of small text,
      // so we keep it large enough for OCR.
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const compressed = await compressImageDataUrl(dataUrl, 1400, 0.85);

      // 1. AI extraction
      const extraction = await extractSonogram(compressed);
      // 2. Store image + row
      const row = await saveSonogram({
        babyId: baby.id,
        userId: authUserId,
        imageDataUrl: compressed,
        extraction,
      });
      setRows((prev) => [row, ...prev]);
      setActive(row);
    } catch (e) {
      console.error("[sonogram-upload]", e);
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDelete(row: SonogramRow) {
    if (!confirm("Delete this sonogram? This can't be undone.")) return;
    await deleteSonogram(row);
    setRows((prev) => prev.filter((r) => r.id !== row.id));
    setActive(null);
  }

  const currentWeeks = gestationalWeeks({
    lmp: baby.lastMenstrualPeriod,
    dueDate: baby.dueDate,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-semibold text-stone-900">
            Sonograms
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Snap each ultrasound — AI reads the measurements and tracks growth
            week to week.
          </p>
          {currentWeeks > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-lilac-100 px-2.5 py-0.5 text-xs font-semibold text-lilac-600">
              <Heart size={11} fill="currentColor" />
              {formatGestationalAge({
                lmp: baby.lastMenstrualPeriod,
                dueDate: baby.dueDate,
              })}
            </p>
          )}
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <ProfileSwitcher />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-2 rounded-full bg-lilac-400 px-4 py-2 font-semibold text-white shadow-md transition hover:bg-lilac-500 disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Reading…
              </>
            ) : (
              <>
                <Camera size={16} /> Add
              </>
            )}
          </button>
        </div>
      </div>

      {/* No `capture` attribute → iOS shows the native action sheet
          (Photo Library / Take Photo / Choose File) instead of jumping
          straight to the camera. */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {error && (
        <div className="rounded-2xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
          {error}
        </div>
      )}

      {/* Album */}
      {loading ? (
        <div className="rounded-3xl bg-white p-12 text-center text-sm text-stone-500 ring-1 ring-stone-100">
          Loading scans…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState onPick={() => fileInputRef.current?.click()} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rows.map((row) => (
            <SonogramThumb
              key={row.id}
              row={row}
              onOpen={() => setActive(row)}
            />
          ))}
        </div>
      )}

      {active && (
        <SonogramDetail
          row={active}
          onClose={() => setActive(null)}
          onDelete={() => handleDelete(active)}
          allRows={rows}
        />
      )}

      <p className="rounded-2xl bg-stone-50 p-3 text-center text-[11px] leading-relaxed text-stone-500">
        AI extraction is informational. Always defer to the radiologist&apos;s
        and your OB/midwife&apos;s assessment of your scans.
      </p>
    </div>
  );
}

function EmptyState({ onPick }: { onPick: () => void }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-lilac-50 via-cream-50 to-lilac-100 p-10 text-center ring-1 ring-lilac-200">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-lilac-300 text-white shadow-sm">
        <Camera size={24} />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold text-stone-900">
        No scans yet
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-stone-600">
        Take a photo of your next ultrasound. Nibble will read the measurements
        and explain what they mean — and keep every scan as a keepsake.
      </p>
      <button
        onClick={onPick}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-lilac-400 px-5 py-2.5 font-semibold text-white shadow-md transition hover:bg-lilac-500"
      >
        <Camera size={16} /> Snap a sonogram
      </button>
    </div>
  );
}

function SonogramThumb({
  row,
  onOpen,
}: {
  row: SonogramRow;
  onOpen: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    signSonogramUrl(row.image_path).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [row.image_path]);

  const label =
    row.ga_weeks != null
      ? `Week ${row.ga_weeks}${row.ga_days ? `+${row.ga_days}` : ""}`
      : row.captured_at
        ? new Date(row.captured_at).toLocaleDateString()
        : "Sonogram";

  return (
    <button
      onClick={onOpen}
      className="group relative aspect-square overflow-hidden rounded-2xl bg-stone-900 text-left shadow-sm ring-1 ring-stone-200 transition hover:shadow-md"
    >
      {url ? (
        <Image
          src={url}
          alt={label}
          fill
          unoptimized
          sizes="(max-width: 640px) 50vw, 200px"
          className="object-cover transition group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 animate-pulse bg-stone-800" />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5">
        <p className="text-xs font-semibold text-white drop-shadow">{label}</p>
        {row.efw_g != null && (
          <p className="text-[10px] text-white/80">{Math.round(row.efw_g)} g</p>
        )}
      </div>
    </button>
  );
}

function SonogramDetail({
  row,
  onClose,
  onDelete,
  allRows,
}: {
  row: SonogramRow;
  onClose: () => void;
  onDelete: () => void;
  allRows: SonogramRow[];
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    signSonogramUrl(row.image_path).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [row.image_path]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-white/95 px-5 py-3 backdrop-blur">
          <p className="font-display text-base font-semibold">
            {row.ga_weeks != null
              ? `Week ${row.ga_weeks}${row.ga_days ? `+${row.ga_days}` : ""}`
              : "Sonogram"}
          </p>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {/* Image */}
          {url ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-stone-900">
              <Image
                src={url}
                alt="Sonogram"
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, 600px"
                className="object-contain"
              />
            </div>
          ) : (
            <div className="aspect-square w-full animate-pulse rounded-2xl bg-stone-100" />
          )}

          {/* AI summary */}
          {row.ai_summary && (
            <div className="rounded-2xl bg-lilac-50 p-4 ring-1 ring-lilac-200">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-lilac-600">
                AI Note
              </p>
              <p className="text-sm leading-relaxed text-stone-800">
                {row.ai_summary}
              </p>
              {row.ai_notes && (
                <p className="mt-2 border-t border-lilac-200 pt-2 text-xs leading-relaxed text-stone-600">
                  {row.ai_notes}
                </p>
              )}
            </div>
          )}

          {/* Measurements */}
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Biometry
            </p>
            <div className="grid grid-cols-2 gap-2">
              <MeasurementPill label="BPD" sub="biparietal diameter" value={row.bpd_mm} unit="mm" weeks={row.ga_weeks} mkey="bpd" />
              <MeasurementPill label="HC"  sub="head circumference"  value={row.hc_mm}  unit="mm" weeks={row.ga_weeks} mkey="hc" />
              <MeasurementPill label="AC"  sub="abdominal circ."     value={row.ac_mm}  unit="mm" weeks={row.ga_weeks} mkey="ac" />
              <MeasurementPill label="FL"  sub="femur length"        value={row.fl_mm}  unit="mm" weeks={row.ga_weeks} mkey="fl" />
              <MeasurementPill label="EFW" sub="estimated weight"    value={row.efw_g}  unit="g"  weeks={row.ga_weeks} mkey="efw" full />
            </div>
          </div>

          {/* Trajectory chart (only when ≥2 scans with EFW) */}
          <EfwChart rows={allRows} highlightId={row.id} />

          <button
            onClick={onDelete}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-stone-100 py-2.5 text-sm font-medium text-stone-600 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={14} /> Delete this scan
          </button>
        </div>
      </div>
    </div>
  );
}

function MeasurementPill({
  label,
  sub,
  value,
  unit,
  weeks,
  mkey,
  full,
}: {
  label: string;
  sub: string;
  value: number | null;
  unit: string;
  weeks: number | null;
  mkey: "bpd" | "hc" | "ac" | "fl" | "efw";
  full?: boolean;
}) {
  const { status, range } = statusFor(value, weeks, mkey);
  const tone = toneFor(status);

  return (
    <div
      className={`${full ? "col-span-2" : ""} rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200`}
    >
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
            {label}
          </p>
          <p className="text-[9px] text-stone-400">{sub}</p>
        </div>
        <p className="font-display text-lg font-semibold text-stone-900">
          {value != null ? `${formatVal(value, unit)} ${unit}` : "—"}
        </p>
      </div>
      {value != null && range && (
        <div className="mt-1.5 flex items-center justify-between">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone.pillClass}`}
          >
            {status === "typical" ? "Normal range" : status === "low" ? "Below typical" : status === "high" ? "Above typical" : ""}
          </span>
          <span className="text-[10px] text-stone-500">
            typical {formatVal(range.min, unit)}–{formatVal(range.max, unit)}
          </span>
        </div>
      )}
    </div>
  );
}

function formatVal(v: number, unit: string): string {
  if (unit === "g") return Math.round(v).toLocaleString();
  return v.toFixed(1);
}

function toneFor(status: MeasurementStatus) {
  switch (status) {
    case "typical":
      return { pillClass: "bg-mint-100 text-mint-500" };
    case "low":
    case "high":
      return { pillClass: "bg-amber-100 text-amber-700" };
    default:
      return { pillClass: "bg-stone-100 text-stone-500" };
  }
}

/**
 * Simple EFW-over-time chart. SVG, no library — keeps bundle lean.
 * Shows each scan's estimated fetal weight as a point on a normalized
 * canvas. Highlights the currently-open scan.
 */
function EfwChart({ rows, highlightId }: { rows: SonogramRow[]; highlightId: string }) {
  const points = rows
    .filter((r) => r.efw_g != null && r.ga_weeks != null)
    .map((r) => ({
      id: r.id,
      weeks: r.ga_weeks! + (r.ga_days ?? 0) / 7,
      weight: r.efw_g!,
    }))
    .sort((a, b) => a.weeks - b.weeks);
  if (points.length < 2) return null;

  const W = 320;
  const H = 140;
  const PAD = 28;
  const xs = points.map((p) => p.weeks);
  const ys = points.map((p) => p.weight);
  const xMin = Math.min(...xs) - 1;
  const xMax = Math.max(...xs) + 1;
  const yMin = 0;
  const yMax = Math.max(...ys) * 1.15;
  const sx = (w: number) => PAD + ((w - xMin) / (xMax - xMin)) * (W - PAD * 2);
  const sy = (g: number) => H - PAD - ((g - yMin) / (yMax - yMin)) * (H - PAD * 2);

  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.weeks).toFixed(1)} ${sy(p.weight).toFixed(1)}`).join(" ");

  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
        Estimated weight over time
      </p>
      <div className="overflow-hidden rounded-2xl bg-cream-50 p-3 ring-1 ring-stone-200">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
          {/* axis */}
          <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#E7E5E4" />
          <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="#E7E5E4" />
          {/* line */}
          <path d={path} fill="none" stroke="#E47B8E" strokeWidth="2.5" strokeLinecap="round" />
          {/* points */}
          {points.map((p) => (
            <circle
              key={p.id}
              cx={sx(p.weeks)}
              cy={sy(p.weight)}
              r={p.id === highlightId ? 6 : 4}
              fill={p.id === highlightId ? "#D15A72" : "#E47B8E"}
              stroke="#fff"
              strokeWidth="2"
            />
          ))}
          {/* x labels */}
          <text x={PAD} y={H - 8} fontSize="10" fill="#A8A29E">
            wk {Math.round(xMin + 1)}
          </text>
          <text x={W - PAD} y={H - 8} fontSize="10" fill="#A8A29E" textAnchor="end">
            wk {Math.round(xMax - 1)}
          </text>
          {/* y label */}
          <text x={4} y={PAD + 4} fontSize="10" fill="#A8A29E">
            {Math.round(yMax).toLocaleString()}g
          </text>
        </svg>
      </div>
    </div>
  );
}
