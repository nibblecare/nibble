"use client";

/**
 * Sonogram (fetal ultrasound) client helpers.
 *
 * Flow on upload:
 *   1. compressImageDataUrl(file) → base64 dataURL
 *   2. POST to /api/ai/sonogram → returns extracted JSON
 *   3. Upload the compressed image to `sonograms/<userId>/<uuid>.jpg`
 *   4. Insert row in `sonograms` with image_path + extraction fields
 *
 * Read path is a straight Supabase select, sorted by captured_at desc
 * (falling back to created_at).
 */

import { supabase } from "@/lib/supabase/client";

export interface SonogramExtraction {
  captured_at?: string;
  ga_weeks?: number | null;
  ga_days?: number | null;
  bpd_mm?: number | null;
  hc_mm?: number | null;
  ac_mm?: number | null;
  fl_mm?: number | null;
  efw_g?: number | null;
  summary: string;
  notes: string;
}

export interface SonogramRow {
  id: string;
  user_id: string;
  baby_id: string;
  image_path: string;
  captured_at: string | null;
  ga_weeks: number | null;
  ga_days: number | null;
  bpd_mm: number | null;
  hc_mm: number | null;
  ac_mm: number | null;
  fl_mm: number | null;
  efw_g: number | null;
  ai_summary: string | null;
  ai_notes: string | null;
  created_at: string;
}

const BUCKET = "sonograms";

/** Extract measurements from a sonogram image via the AI route. */
export async function extractSonogram(
  imageDataUrl: string,
): Promise<SonogramExtraction> {
  const res = await fetch("/api/ai/sonogram", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: imageDataUrl }),
  });
  const json = (await res.json()) as
    | { ok: true; extraction: SonogramExtraction }
    | { ok: false; error: string };
  if (!json.ok) throw new Error(json.error ?? "extract_failed");
  return json.extraction;
}

/** Upload image to the sonograms bucket and insert the row. */
export async function saveSonogram(input: {
  babyId: string;
  userId: string;
  imageDataUrl: string;
  extraction: SonogramExtraction;
}): Promise<SonogramRow> {
  if (!supabase) throw new Error("Supabase not configured");

  // Convert dataURL to Blob
  const blobMatch = input.imageDataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!blobMatch) throw new Error("invalid_image");
  const mime = blobMatch[1];
  const ext = mime.split("/")[1].replace("jpeg", "jpg");
  const bytes = Uint8Array.from(atob(blobMatch[2]), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: mime });

  // Path convention is enforced by RLS: <userId>/<uuid>.<ext>
  const objectId = crypto.randomUUID();
  const path = `${input.userId}/${objectId}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: mime, upsert: false });
  if (uploadErr) throw uploadErr;

  // Build the row
  const ex = input.extraction;
  const row = {
    user_id: input.userId,
    baby_id: input.babyId,
    image_path: path,
    captured_at: ex.captured_at && ex.captured_at.length >= 10 ? ex.captured_at : null,
    ga_weeks: typeof ex.ga_weeks === "number" ? ex.ga_weeks : null,
    ga_days: typeof ex.ga_days === "number" ? ex.ga_days : null,
    bpd_mm: typeof ex.bpd_mm === "number" ? ex.bpd_mm : null,
    hc_mm:  typeof ex.hc_mm  === "number" ? ex.hc_mm  : null,
    ac_mm:  typeof ex.ac_mm  === "number" ? ex.ac_mm  : null,
    fl_mm:  typeof ex.fl_mm  === "number" ? ex.fl_mm  : null,
    efw_g:  typeof ex.efw_g  === "number" ? ex.efw_g  : null,
    ai_summary: ex.summary || null,
    ai_notes: ex.notes || null,
    ai_raw: ex as unknown as Record<string, unknown>,
  };

  const { data, error } = await supabase
    .from("sonograms")
    .insert(row)
    .select("*")
    .single();
  if (error) throw error;
  return data as SonogramRow;
}

export async function listSonograms(babyId: string): Promise<SonogramRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("sonograms")
    .select("*")
    .eq("baby_id", babyId)
    .order("captured_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[sonogram] list error", error);
    return [];
  }
  return (data ?? []) as SonogramRow[];
}

export async function deleteSonogram(row: SonogramRow): Promise<void> {
  if (!supabase) return;
  await supabase.storage.from(BUCKET).remove([row.image_path]);
  await supabase.from("sonograms").delete().eq("id", row.id);
}

/** Get a short-lived signed URL for displaying a sonogram image. */
export async function signSonogramUrl(path: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 60 * 60); // 1 hour
  if (error) {
    console.error("[sonogram] sign error", error);
    return null;
  }
  return data?.signedUrl ?? null;
}

// ============================================================
// Reference ranges — approximate ±2 SD typical values per GA week.
// Sourced from Hadlock / Verburg fetal biometry reference tables;
// kept compact for v1. These are guidance pills, not diagnostic.
// ============================================================

interface Range {
  /** millimetres (or grams for efw) */
  min: number;
  median: number;
  max: number;
}

// Sparse table; weeks not listed will be interpolated.
const REF: Record<number, { bpd: Range; hc: Range; ac: Range; fl: Range; efw: Range }> = {
  14: { bpd: { min: 23, median: 27, max: 31 }, hc: { min: 92,  median: 103, max: 114 }, ac: { min: 79,  median: 88,  max: 97  }, fl: { min: 12, median: 14, max: 17 }, efw: { min: 80,   median: 93,   max: 110  } },
  18: { bpd: { min: 37, median: 42, max: 47 }, hc: { min: 143, median: 156, max: 169 }, ac: { min: 124, median: 137, max: 150 }, fl: { min: 23, median: 27, max: 30 }, efw: { min: 200,  median: 234,  max: 278  } },
  22: { bpd: { min: 50, median: 55, max: 60 }, hc: { min: 188, median: 203, max: 218 }, ac: { min: 165, median: 178, max: 191 }, fl: { min: 35, median: 39, max: 43 }, efw: { min: 410,  median: 477,  max: 553  } },
  26: { bpd: { min: 60, median: 66, max: 72 }, hc: { min: 225, median: 241, max: 257 }, ac: { min: 204, median: 222, max: 240 }, fl: { min: 45, median: 49, max: 54 }, efw: { min: 720,  median: 845,  max: 994  } },
  30: { bpd: { min: 71, median: 76, max: 82 }, hc: { min: 257, median: 273, max: 289 }, ac: { min: 240, median: 261, max: 282 }, fl: { min: 54, median: 58, max: 63 }, efw: { min: 1180, median: 1394, max: 1647 } },
  34: { bpd: { min: 80, median: 86, max: 92 }, hc: { min: 286, median: 302, max: 318 }, ac: { min: 277, median: 301, max: 326 }, fl: { min: 62, median: 67, max: 71 }, efw: { min: 1810, median: 2146, max: 2547 } },
  38: { bpd: { min: 88, median: 93, max: 99 }, hc: { min: 309, median: 325, max: 341 }, ac: { min: 315, median: 343, max: 372 }, fl: { min: 69, median: 73, max: 78 }, efw: { min: 2540, median: 3025, max: 3603 } },
  40: { bpd: { min: 92, median: 96, max: 101 }, hc: { min: 318, median: 332, max: 346 }, ac: { min: 334, median: 363, max: 393 }, fl: { min: 71, median: 76, max: 80 }, efw: { min: 2860, median: 3404, max: 4048 } },
};

type MeasurementKey = "bpd" | "hc" | "ac" | "fl" | "efw";

function interpolateRange(weeks: number, key: MeasurementKey): Range | null {
  const known = Object.keys(REF).map(Number).sort((a, b) => a - b);
  if (weeks <= known[0]) return REF[known[0]][key];
  if (weeks >= known[known.length - 1]) return REF[known[known.length - 1]][key];
  for (let i = 0; i < known.length - 1; i++) {
    const lo = known[i];
    const hi = known[i + 1];
    if (weeks >= lo && weeks <= hi) {
      const t = (weeks - lo) / (hi - lo);
      const a = REF[lo][key];
      const b = REF[hi][key];
      return {
        min:    a.min    + (b.min    - a.min)    * t,
        median: a.median + (b.median - a.median) * t,
        max:    a.max    + (b.max    - a.max)    * t,
      };
    }
  }
  return null;
}

export type MeasurementStatus = "low" | "typical" | "high" | "unknown";

export function statusFor(
  value: number | null,
  weeks: number | null | undefined,
  key: MeasurementKey,
): { status: MeasurementStatus; range: Range | null } {
  if (value == null || weeks == null) return { status: "unknown", range: null };
  const range = interpolateRange(weeks, key);
  if (!range) return { status: "unknown", range: null };
  if (value < range.min) return { status: "low", range };
  if (value > range.max) return { status: "high", range };
  return { status: "typical", range };
}
