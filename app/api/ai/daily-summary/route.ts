import { NextResponse } from "next/server";

/**
 * Daily summary — DeepSeek V4 Flash generates a short paragraph + list of
 * low nutrients + recipe suggestions to fill the gap.
 */

const MODEL = "deepseek-v4-flash";

const SYSTEM_PROMPT = `You are a pediatric nutrition assistant. The user will send you a baby context block (age, allergies, today's intake vs WHO targets). Return a short daily summary as JSON.

Be encouraging and concrete. If a nutrient is low, name 2-3 SPECIFIC foods that fix it.

CRITICAL age rule: if the baby is under 6 months, they must ONLY receive breastmilk or infant formula — never suggest solid foods, purees, cereals, water, juice, or cow's milk. In that case the "recipes" array should contain only milk-feeding guidance (e.g. "Continue breastmilk on demand", "Top up formula feed"), the WHO targets in the context do NOT apply, and the summary should reassure the parent that exclusive milk feeding is exactly right. For 6–12 months avoid honey, cow's milk as a drink, added salt/sugar, and choking hazards. For 12+ months, avoid whole nuts/popcorn/hard candy until age 4. Always respect allergies and dietary restrictions.

Return ONLY this JSON shape, no markdown:
{
  "summary": "A 1-2 sentence cheerful summary of how today's going.",
  "gaps": ["Iron", "Calcium"],          // labels of nutrients that are <70% of target (max 4)
  "recipes": [
    { "name": "Lentil purée with spinach", "why": "Packed with iron + folate — perfect for tonight." },
    { "name": "Whole-milk yogurt with mashed banana", "why": "Boosts calcium and is easy for a baby to eat." }
  ],                                     // 2-3 ideas total, choose recipes that close the biggest gaps
  "status": "good" | "low" | "missing"   // good = on track; low = some gaps; missing = barely any meals logged today
}`;

export async function POST(req: Request) {
  const apiKey = process.env.NIBBLE_DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "not_configured" },
      { status: 503 },
    );
  }

  let body: { context: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_request" },
      { status: 400 },
    );
  }
  if (!body.context) {
    return NextResponse.json(
      { ok: false, error: "missing_context" },
      { status: 400 },
    );
  }

  try {
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: body.context },
        ],
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        temperature: 0.4,
        max_tokens: 800,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("daily-summary deepseek error", res.status, detail.slice(0, 300));
      return NextResponse.json(
        { ok: false, error: "ai_error" },
        { status: 500 },
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    if (!text) {
      return NextResponse.json(
        { ok: false, error: "empty_response" },
        { status: 500 },
      );
    }

    try {
      const parsed = JSON.parse(text);
      return NextResponse.json({ ok: true, summary: parsed });
    } catch {
      console.error("daily-summary parse failed:", text.slice(0, 300));
      return NextResponse.json(
        { ok: false, error: "bad_response" },
        { status: 500 },
      );
    }
  } catch (err) {
    console.error("daily-summary error", err);
    return NextResponse.json(
      { ok: false, error: "ai_error" },
      { status: 500 },
    );
  }
}
