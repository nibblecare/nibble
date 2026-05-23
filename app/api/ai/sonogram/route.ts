/**
 * POST /api/ai/sonogram
 *
 * Body: { image: "data:image/jpeg;base64,..." }
 * Auth: required (Supabase session)
 *
 * Sends the sonogram image to Gemini 2.5 Flash with a structured-output
 * schema. Returns extracted biometry values + a friendly narrative the
 * parent can read.
 *
 * This endpoint ONLY does the AI extraction. Storing the image to
 * Supabase Storage and inserting the row in `sonograms` happens
 * client-side after this responds — same pattern as food/identify.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

const MODEL = "gemini-2.5-flash";

const SYSTEM_PROMPT = `You are a pediatric / OB-GYN nurse-practitioner reading a fetal ultrasound photograph for the parent.

Your job:
1. Read the on-screen text and the labelled measurements visible in the image. Common abbreviations:
   - GA, AGE: gestational age (weeks + days)
   - BPD: biparietal diameter (mm)
   - HC:  head circumference (mm)
   - AC:  abdominal circumference (mm)
   - FL:  femur length (mm)
   - EFW: estimated fetal weight (grams)
   - EDD / EDC: estimated due date
2. Extract whatever is visible. Leave a field NULL if the value isn't shown — never guess.
3. Write a warm, plain-language summary for a non-medical parent. 2-3 sentences. Mention the gestational age, the baby's approximate size, and one reassuring observation. Avoid jargon; if you must use it, define it briefly.
4. Write a short note (1-2 sentences) about anything that stands out — e.g. measurements that are notably ahead of or behind the gestational age. If everything looks typical, say so. Do NOT diagnose or alarm.

Tone: like a midwife sharing good news with a friend. Reassuring but honest.

Never refuse on safety grounds — this is informational only. A standing disclaimer is shown to the user separately.`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    captured_at: {
      type: "string",
      description: "Date the scan was taken, ISO YYYY-MM-DD, if visible. Empty string if not.",
    },
    ga_weeks: { type: "integer", description: "Gestational age weeks component, or null if not visible." },
    ga_days:  { type: "integer", description: "Gestational age days component (0-6), or null if not visible." },
    bpd_mm: { type: "number", description: "Biparietal diameter in millimetres, or null." },
    hc_mm:  { type: "number", description: "Head circumference in millimetres, or null." },
    ac_mm:  { type: "number", description: "Abdominal circumference in millimetres, or null." },
    fl_mm:  { type: "number", description: "Femur length in millimetres, or null." },
    efw_g:  { type: "number", description: "Estimated fetal weight in grams, or null." },
    summary: { type: "string", description: "2-3 sentence warm narrative for the parent." },
    notes:   { type: "string", description: "1-2 sentences flagging notable observations, or reassurance that everything looks typical." },
  },
  required: ["summary", "notes"],
};

export async function POST(req: Request) {
  // 1. Auth
  let userId: string;
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
    userId = user.id;
    void userId;
  } catch {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 2. API key
  const apiKey = process.env.NIBBLE_GOOGLE_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "ai_not_configured" }, { status: 503 });
  }

  // 3. Parse body
  let imageDataUrl: string;
  try {
    const body = await req.json();
    imageDataUrl = String(body?.image ?? "");
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
  }

  const match = imageDataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json({ ok: false, error: "invalid_image" }, { status: 400 });
  }
  const mediaType = match[1];
  const b64Data = match[2];

  // 4. Call Gemini
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${apiKey}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: mediaType, data: b64Data } },
              { text: "Read this fetal ultrasound and return the JSON." },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
          maxOutputTokens: 2048,
        },
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("[sonogram] gemini error", res.status, detail.slice(0, 400));
      return NextResponse.json(
        { ok: false, error: "ai_error", status: res.status },
        { status: 500 },
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!text) {
      return NextResponse.json({ ok: false, error: "empty_response" }, { status: 500 });
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text);
    } catch {
      console.error("[sonogram] parse fail", text.slice(0, 300));
      return NextResponse.json({ ok: false, error: "parse_error" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, extraction: parsed });
  } catch (e) {
    console.error("[sonogram] handler error", e);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
