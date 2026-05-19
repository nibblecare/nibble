import { NextResponse } from "next/server";
import type { NutrientTotals } from "@/lib/types";

/**
 * Identify a food from a photo using Gemini 2.5 Flash.
 *
 * For packaged foods, Gemini reads the nutrition label directly from the
 * photo — this IS the official manufacturer data, no web lookup needed.
 *
 * For homemade / fresh foods, Gemini estimates from the visible food.
 *
 * Required env var: NIBBLE_GOOGLE_API_KEY
 */

const MODEL = "gemini-2.5-flash";

const SYSTEM_PROMPT = `You are a pediatric nutrition expert analyzing a photo of food.

Your task:
1. Identify the food in the photo.
2. Determine if it's packaged (jar, pouch, box, bottle, can, wrapper) or fresh/homemade.
3. For PACKAGED foods, examine the photo carefully for:
   - Brand name (top of label, logo)
   - Product name (e.g. "Organic Apple Banana Puree")
   - VISIBLE NUTRITION FACTS PANEL — if you can read it, use those EXACT values
   - Ingredients list (often the best clue for what nutrients are present)
   - Barcode (note if visible but don't include in output)
4. For FRESH/HOMEMADE foods, estimate nutrition from typical USDA reference values.

For PACKAGED foods with a visible nutrition label:
- Set source = "label"
- Read what IS printed on the label directly: typically calories, protein,
  carbs, fat, fiber, sodium, and sometimes 2–4 highlighted micronutrients
  (often iron, calcium, vitamin D, vitamin C).
- For vitamins/minerals only listed as % DV, convert using standard adult DVs:
  Vit A = % × 9.0 mcg, Vit C = % × 0.9 mg, Vit D = % × 0.2 mcg,
  Vit B6 = % × 0.017 mg, Vit B12 = % × 0.024 mcg, Riboflavin = % × 0.013 mg,
  Folate = % × 4.0 mcg, Iron = % × 0.18 mg, Zinc = % × 0.11 mg,
  Calcium = % × 13.0 mg
- If serving size is on the label, use that as portionGrams
- Convert per-serving values to per-100g for nutritionPer100g

**FILL IN MISSING MICRONUTRIENTS (important):**
Most baby-food labels in real markets show only calories + macros + one or
two highlighted micronutrients. The other vitamins/minerals are present in
the food but legally don't have to be disclosed. Do NOT leave them at 0.

For any nutrient field that is NOT printed on the label:
- Estimate the value from typical USDA / FoodData Central reference values
  for that exact food (or the closest match by ingredients).
- Example: a "spinach + pear pouch" label that only shows calories, protein,
  carbs, fat, fiber, sodium, iron → you should still fill in vitamin A,
  vitamin C, folate, calcium, etc. using USDA values for spinach+pear puree.
- For composite/processed foods, use the dominant ingredients (top 2–3 in
  the ingredients list) to estimate the missing micronutrients.
- Be conservative — when in doubt, use the lower end of plausible values.

For packaged foods WHERE LABEL IS NOT VISIBLE or fresh/homemade foods:
- Set source = "estimate"
- Use typical USDA reference values for that food across all nutrients.

Be conservative. Babies need accurate portion estimates — err small on portion size.

Return ONLY JSON matching the response schema. No markdown.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    identified: {
      type: "BOOLEAN",
      description: "true if you can confidently identify a food",
    },
    name: {
      type: "STRING",
      description:
        "Product name. For packaged: full product name. For fresh: descriptive (e.g. 'Mashed banana').",
    },
    brand: {
      type: "STRING",
      description:
        "Brand name if packaged and visible (e.g. 'Gerber', 'Plum Organics'). Empty string if not packaged or not visible.",
    },
    source: {
      type: "STRING",
      enum: ["label", "estimate"],
      description:
        "'label' = read directly off the packaging nutrition facts panel. 'estimate' = computed from typical reference values.",
    },
    portionGrams: {
      type: "NUMBER",
      description:
        "Typical/recommended serving in grams. For packaged, use the label's serving size.",
    },
    portionLabel: {
      type: "STRING",
      description:
        "Human label like '1 pouch (113g)' or '1 medium banana (118g)'",
    },
    confidence: {
      type: "STRING",
      enum: ["high", "medium", "low"],
      description:
        "'high' for clear label reads, 'medium' for clear estimates, 'low' for ambiguous photos",
    },
    nutritionPer100g: {
      type: "OBJECT",
      properties: {
        calories: { type: "NUMBER" },
        protein: { type: "NUMBER" },
        carbs: { type: "NUMBER" },
        fat: { type: "NUMBER" },
        fiber: { type: "NUMBER" },
        vitaminA: { type: "NUMBER", description: "mcg" },
        vitaminC: { type: "NUMBER", description: "mg" },
        vitaminD: { type: "NUMBER", description: "mcg" },
        vitaminB6: { type: "NUMBER", description: "mg" },
        vitaminB12: { type: "NUMBER", description: "mcg" },
        riboflavin: { type: "NUMBER", description: "mg" },
        folate: { type: "NUMBER", description: "mcg" },
        iron: { type: "NUMBER", description: "mg" },
        zinc: { type: "NUMBER", description: "mg" },
        calcium: { type: "NUMBER", description: "mg" },
      },
      required: [
        "calories",
        "protein",
        "carbs",
        "fat",
        "fiber",
        "vitaminA",
        "vitaminC",
        "vitaminD",
        "vitaminB6",
        "vitaminB12",
        "riboflavin",
        "folate",
        "iron",
        "zinc",
        "calcium",
      ],
    },
    allergenTags: {
      type: "ARRAY",
      items: {
        type: "STRING",
        enum: [
          "milk",
          "egg",
          "peanut",
          "tree-nut",
          "soy",
          "wheat",
          "fish",
          "shellfish",
          "sesame",
        ],
      },
    },
    minAgeMonths: {
      type: "NUMBER",
      description:
        "Min recommended age in months (0 breast milk, 4 first solids, 6 most, 8+ finger foods, 12+ cow's milk/honey)",
    },
  },
  required: [
    "identified",
    "name",
    "brand",
    "source",
    "portionGrams",
    "portionLabel",
    "confidence",
    "nutritionPer100g",
    "allergenTags",
    "minAgeMonths",
  ],
};

interface IdentifyResponse {
  identified: boolean;
  name: string;
  brand: string;
  source: "label" | "estimate";
  portionGrams: number;
  portionLabel: string;
  confidence: "high" | "medium" | "low";
  nutritionPer100g: NutrientTotals;
  allergenTags: string[];
  minAgeMonths: number;
}

export async function POST(req: Request) {
  const apiKey =
    process.env.NIBBLE_GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "not_configured" },
      { status: 503 },
    );
  }

  let imageDataUrl: string;
  try {
    const body = await req.json();
    imageDataUrl = String(body?.image ?? "");
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_request" },
      { status: 400 },
    );
  }

  const match = imageDataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json(
      { ok: false, error: "invalid_image" },
      { status: 400 },
    );
  }
  const mediaType = match[1];
  const b64Data = match[2];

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
              { text: "Identify this food and return the JSON." },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
          maxOutputTokens: 4096,
        },
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("gemini error", res.status, detail.slice(0, 400));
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
      return NextResponse.json(
        { ok: false, error: "empty_response" },
        { status: 500 },
      );
    }

    let parsed: IdentifyResponse;
    try {
      parsed = JSON.parse(text) as IdentifyResponse;
    } catch {
      console.error("parse failed:", text.slice(0, 300));
      return NextResponse.json(
        { ok: false, error: "bad_response" },
        { status: 500 },
      );
    }

    if (!parsed.identified) {
      return NextResponse.json({
        ok: false,
        error: "not_identified",
        confidence: parsed.confidence,
      });
    }

    return NextResponse.json({ ok: true, food: parsed });
  } catch (err) {
    console.error("identify error", err);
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
