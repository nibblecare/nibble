import { NextResponse } from "next/server";
import type { NutrientTotals } from "@/lib/types";

/**
 * Estimate the nutrition of any food name using DeepSeek V3.
 *
 * DeepSeek V3 uses an OpenAI-compatible API and is ~30% cheaper than Gemini
 * 2.5 Flash-Lite while delivering comparable quality on nutrition recall.
 *
 * Required env var (one of):
 *   - NIBBLE_DEEPSEEK_API_KEY  (preferred — direct DeepSeek API)
 *   - NIBBLE_GOOGLE_API_KEY    (fallback — Gemini 2.5 Flash-Lite)
 *
 * Get a DeepSeek key at: https://platform.deepseek.com/api_keys
 */

// DeepSeek V4 Flash (released April 24, 2026). Replaces `deepseek-chat`
// which is being deprecated. Non-thinking mode is the default for this model;
// we explicitly disable thinking below since nutrition lookup is a simple
// recall task that doesn't need reasoning.
const DEEPSEEK_MODEL = "deepseek-v4-flash";
const GEMINI_MODEL = "gemini-2.5-flash-lite";

const SYSTEM_PROMPT = `You are a pediatric nutrition expert. Given the name of a food, estimate USDA-aligned nutrition data per 100g and a sensible default portion size for a child or toddler.

Be conservative. If the food is ambiguous (e.g. "pasta"), assume the most common preparation. Always return realistic values — a fruit shouldn't have 50g of protein.

Return ONLY JSON, no markdown fences, no commentary. The JSON must have this exact shape:

{
  "identified": boolean,           // true if you can confidently estimate
  "name": string,                  // cleaned, properly capitalized (e.g. "Spaghetti Bolognese")
  "portionGrams": number,          // default portion in grams; typical 30-200g for a child
  "portionLabel": string,          // human label like "1 cup (200g)" or "1 slice (60g)"
  "confidence": "high" | "medium" | "low",
  "nutritionPer100g": {
    "calories": number,            // kcal per 100g
    "protein": number,             // g per 100g
    "carbs": number,               // g per 100g
    "fat": number,                 // g per 100g
    "fiber": number,               // g per 100g
    "vitaminA": number,            // mcg per 100g
    "vitaminC": number,            // mg per 100g
    "vitaminD": number,            // mcg per 100g
    "vitaminB6": number,           // mg per 100g
    "vitaminB12": number,          // mcg per 100g
    "riboflavin": number,          // mg per 100g (vitamin B2)
    "folate": number,              // mcg per 100g (vitamin B9)
    "iron": number,                // mg per 100g
    "zinc": number,                // mg per 100g
    "calcium": number              // mg per 100g
  },
  "allergenTags": string[],        // subset of: "milk","egg","peanut","tree-nut","soy","wheat","fish","shellfish","sesame". Empty if none.
  "minAgeMonths": number           // min recommended age: 0 breast milk, 4 first solids, 6 most, 8+ finger foods, 12+ cow's milk/honey
}

If you cannot identify a food, return identified=false and set other fields to safe defaults.`;

interface EstimateResponse {
  identified: boolean;
  name: string;
  portionGrams: number;
  portionLabel: string;
  confidence: "high" | "medium" | "low";
  nutritionPer100g: NutrientTotals;
  allergenTags: string[];
  minAgeMonths: number;
}

// ===== Provider implementations =====

async function callDeepSeek(
  apiKey: string,
  query: string,
): Promise<{ ok: true; food: EstimateResponse } | { ok: false; error: string }> {
  const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Estimate nutrition for: "${query}"`,
        },
      ],
      response_format: { type: "json_object" },
      // Disable V4 reasoning — we want a fast lookup, not chain-of-thought
      thinking: { type: "disabled" },
      temperature: 0.1,
      max_tokens: 1024,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error("deepseek error", res.status, detail.slice(0, 300));
    return { ok: false, error: "ai_error" };
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text) return { ok: false, error: "empty_response" };

  try {
    const parsed = JSON.parse(text) as EstimateResponse;
    if (!parsed.identified) return { ok: false, error: "not_identified" };
    return { ok: true, food: parsed };
  } catch {
    console.error("deepseek parse failed:", text.slice(0, 300));
    return { ok: false, error: "bad_response" };
  }
}

async function callGemini(
  apiKey: string,
  query: string,
): Promise<{ ok: true; food: EstimateResponse } | { ok: false; error: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [
        {
          role: "user",
          parts: [{ text: `Estimate nutrition for: "${query}"` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
        maxOutputTokens: 1024,
      },
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error("gemini fallback error", res.status, detail.slice(0, 300));
    return { ok: false, error: "ai_error" };
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) return { ok: false, error: "empty_response" };

  try {
    const parsed = JSON.parse(text) as EstimateResponse;
    if (!parsed.identified) return { ok: false, error: "not_identified" };
    return { ok: true, food: parsed };
  } catch {
    return { ok: false, error: "bad_response" };
  }
}

// ===== Route handler =====

export async function POST(req: Request) {
  const deepseekKey = process.env.NIBBLE_DEEPSEEK_API_KEY?.trim();
  const geminiKey =
    process.env.NIBBLE_GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();

  if (!deepseekKey && !geminiKey) {
    return NextResponse.json(
      { ok: false, error: "not_configured" },
      { status: 503 },
    );
  }

  let query: string;
  try {
    const body = await req.json();
    query = String(body?.query ?? "").trim();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_request" },
      { status: 400 },
    );
  }

  if (!query || query.length < 2) {
    return NextResponse.json(
      { ok: false, error: "query_too_short" },
      { status: 400 },
    );
  }

  try {
    // Prefer DeepSeek; fall back to Gemini only if DeepSeek key isn't set.
    const result = deepseekKey
      ? await callDeepSeek(deepseekKey, query)
      : await callGemini(geminiKey!, query);

    if (!result.ok) {
      return NextResponse.json(result);
    }
    return NextResponse.json({ ok: true, food: result.food });
  } catch (err) {
    console.error("estimate error", err);
    return NextResponse.json(
      {
        ok: false,
        error: "ai_error",
        detail: err instanceof Error ? err.message : "unknown",
      },
      { status: 500 },
    );
  }
}
