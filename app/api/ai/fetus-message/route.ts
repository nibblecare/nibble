/**
 * POST /api/ai/fetus-message
 *
 * Generates a short message in the voice of the fetus, addressed to mom.
 * Used on the Today tab in pregnancy mode — replaces the trimester strip
 * + daily summary banner with a warm, personal moment.
 *
 * Body: {
 *   week: number,             // gestational week (1-40)
 *   trimester: 1 | 2 | 3,
 *   motherFirstName?: string,
 *   recentFoods?: string[],   // last 1-2 days of foods (names only)
 *   lastUserChatMessage?: string | null,
 *   dueDate?: string | null,
 * }
 *
 * Returns: { message: string }
 *
 * Cheap + fast: this fires once per day per user (client caches in
 * localStorage). Uses DeepSeek V4 Flash for low latency.
 */

import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

const MODEL = "deepseek-v4-flash";

function systemPrompt(week: number, trimester: 1 | 2 | 3): string {
  return `You write in the voice of a developing baby in the womb, speaking warmly to their mother. Stay in character — talk in first person ("I"), call her "mama" or just nothing (don't overuse pet names).

Tone: tender, hopeful, a little playful, never saccharine, never clinical. Sound like a 4-year-old's imagination of what a baby would say. Short sentences. One emoji at most, and only when it lands naturally.

Length: 1-3 sentences. Maximum 35 words.

Content priorities (pick ONE per message, vary across calls):
  • If the user provides a recent ultrasound (within the last few days) → this is the HIGHEST priority. Mom just got a peek at you — react with joy in your voice. Examples:
      sonogram today → "Did you see me waving today? I saw you too, in a way."
      sonogram yesterday at GA 22w → "I loved seeing you at the scan yesterday. I'm getting so much bigger 💗"
      sonogram 5 days ago with AI summary mentioning steady growth → "The doctor said I'm growing well — I'm trying my best in here."
    Reframe what the radiologist measured as something the baby noticed about being seen. Never repeat numbers (BPD, HC, etc.) — that's clinical, you're a baby.
  • If the user provides "Last thing mom asked Nibble" → this is the SECOND highest priority. Respond to mom's worry in character. Examples:
      mom asked "am I getting enough iron?" → "All this iron you're giving me is making my blood strong, mama 💪"
      mom asked "is it normal to feel tired?" → "I'm working hard in here, no wonder you're tired. Rest — I'm safe."
      mom asked "what should I eat for dinner?" → "Something with leafy greens? I need that folate to keep growing."
    Reframe what she asked as something the baby noticed, never quote her question back literally.
  • Otherwise, reference what's developing this specific week (eyes opening, taste buds forming, hearing voices, etc. — based on real fetal development at week ${week}, trimester ${trimester})
  • Thank her for a specific nutrient she gave today (if foods are mentioned)
  • Express curiosity about the next meal or the world outside
  • Share a tiny milestone ("I'm the size of a strawberry this week!")

Do NOT:
  • Give medical advice
  • Mention diagnoses, percentiles, or warnings
  • Use jargon (no "biparietal diameter")
  • Sign off ("love, baby")
  • Use baby talk or misspellings

Return JSON: { "message": "..." }`;
}

export async function POST(req: Request) {
  // 1. Auth
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 2. API key
  const apiKey = process.env.NIBBLE_DEEPSEEK_API_KEY ?? process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "ai_not_configured" }, { status: 503 });
  }

  // 3. Parse body
  type Body = {
    week?: number;
    trimester?: 1 | 2 | 3;
    motherFirstName?: string;
    recentFoods?: string[];
    lastUserChatMessage?: string | null;
    dueDate?: string | null;
    /** Most recent sonogram in the last ~14 days, if any. */
    recentSonogram?: {
      daysAgo: number;
      gaWeeks?: number | null;
      summary?: string | null;
    } | null;
  };
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_request" }, { status: 400 });
  }

  const week = Math.max(1, Math.min(40, Number(body.week ?? 12)));
  const trimester = (body.trimester ?? (week < 14 ? 1 : week < 28 ? 2 : 3)) as 1 | 2 | 3;
  const foods = (body.recentFoods ?? []).slice(0, 6);
  const lastChat = (body.lastUserChatMessage ?? "").slice(0, 240);

  // Build the user-turn context string
  const contextLines: string[] = [`Current gestational week: ${week} (trimester ${trimester}).`];
  if (body.motherFirstName) contextLines.push(`Mother's first name: ${body.motherFirstName}.`);
  if (foods.length) {
    contextLines.push(
      `Foods mom ate recently: ${foods.join(", ")}. You can reference one nutrient these support.`,
    );
  }
  if (lastChat) {
    contextLines.push(
      `Last thing mom asked Nibble: "${lastChat}". Optionally reassure her about this — don't repeat the question.`,
    );
  }
  const sono = body.recentSonogram;
  if (sono && typeof sono.daysAgo === "number" && sono.daysAgo <= 14) {
    const when =
      sono.daysAgo === 0
        ? "today"
        : sono.daysAgo === 1
          ? "yesterday"
          : `${sono.daysAgo} days ago`;
    contextLines.push(
      `Mom uploaded a new ultrasound ${when}${sono.gaWeeks ? ` at GA ${sono.gaWeeks}w` : ""}.${
        sono.summary
          ? ` The AI summary of that scan was: "${sono.summary.slice(0, 280)}". You can reference what was seen, in YOUR voice as the baby (not the radiologist's voice).`
          : ""
      } This is a HIGH-EMOTION moment — prioritize warmth.`,
    );
  }
  contextLines.push(
    `Write today's message. Vary from previous messages — never start with the same word twice in a row.`,
  );

  // 4. Call DeepSeek
  try {
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt(week, trimester) },
          { role: "user", content: contextLines.join("\n") },
        ],
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        temperature: 1.0, // High variance — we want fresh messages each day
        max_tokens: 200,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      console.error("[fetus-message] upstream error", res.status, detail.slice(0, 300));
      return NextResponse.json({ ok: false, error: "ai_error" }, { status: 500 });
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    let parsed: { message?: string };
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error("[fetus-message] parse fail", raw.slice(0, 200));
      return NextResponse.json({ ok: false, error: "parse_error" }, { status: 500 });
    }

    const message = (parsed.message ?? "").trim();
    if (!message) {
      return NextResponse.json({ ok: false, error: "empty_message" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message });
  } catch (e) {
    console.error("[fetus-message] handler error", e);
    return NextResponse.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
