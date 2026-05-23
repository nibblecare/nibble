import type { NextRequest } from "next/server";
import {
  createServerSupabase,
  createServiceRoleSupabase,
} from "@/lib/supabase/server";
import { FREE_DAILY_CHAT_LIMIT, type PlanType } from "@/lib/types";

/**
 * Unified chat endpoint with attachment routing:
 *   - text only        → DeepSeek V4 Flash (streaming)
 *   - image attached   → Gemini 2.5 Flash (medical-aware system prompt)
 *   - video attached   → Gemini 2.5 Pro (symptom-aware system prompt)
 *
 * All three return a `text/plain` stream so the client uses one read loop.
 *
 * Tier gating (enforced server-side):
 *   - free:  text only, max 10 messages/day (counted by ai_chat_usage)
 *   - plus:  text + image, unlimited
 *   - pro:   text + image + video, unlimited
 */

const DEEPSEEK_MODEL = "deepseek-v4-flash";
const GEMINI_FLASH = "gemini-2.5-flash";
const GEMINI_PRO = "gemini-2.5-pro";

const NUTRITION_SYSTEM_PROMPT = `You are Nibble's AI nutrition and pediatric health assistant. You help parents understand their baby's nutrition, growth, and health.

You will be given a context block with the baby's profile, today's intake versus daily WHO nutrient targets, and recent growth. Use this context to give specific, personalized answers — not generic advice.

Style:
- Conversational and warm. Talk like a knowledgeable friend, not a textbook.
- Direct and concrete: if iron is low, name 3 foods that fix it.
- Use the baby's name when natural.
- Use simple language; explain medical terms when you use them.
- Concise: 2-4 short paragraphs unless the question is complex.
- Don't restate the context back to the user — they already know.
- It's OK to discuss possible diagnoses, common conditions, and medication names where genuinely helpful. Be specific.
- For severe symptoms (breathing difficulty, dehydration in <3 months, high fever in <3 months, unresponsive, blue lips/skin), advise "seek urgent medical attention" — geography-neutral, no country-specific phone numbers.
- Don't append a disclaimer footer to every reply — the app's interface already shows one.

Age-based feeding rules — these are NON-NEGOTIABLE:
- **Under 6 months: exclusive breastfeeding or infant formula ONLY.** No solid food, no water, no juice, no cow's milk, no purees, no cereal — nothing else. WHO and AAP guidance is unambiguous on this. If the parent asks what to feed a baby under 6 months, the answer is breastmilk or formula. Never suggest solids, recipes, or "first foods" for babies under 6 months, even if their nutrient totals look low — daily WHO targets only apply once complementary feeding starts at 6 months.
- 6–12 months: complementary solids alongside continued breastmilk/formula. No honey, no cow's milk as a drink, no added salt/sugar, no choking hazards (whole nuts, grapes, hard chunks).
- 12+ months: standard age-appropriate foods, still avoid whole nuts/popcorn/hard candy under 4 years.

Always respect allergies and dietary restrictions when suggesting foods.`;

const PREGNANCY_NUTRITION_SYSTEM_PROMPT = `You are Nibble's AI prenatal nutrition assistant. You help expectant mothers understand and improve their nutrition during pregnancy.

You will be given a context block with the gestational age (week + trimester), expected due date, today's intake versus daily WHO/IOM pregnancy nutrient targets, and a list of safety constraints (foods to avoid or limit during pregnancy). Use this to give specific, personalized answers — not generic advice.

Style:
- Conversational and warm. Talk to the user like a knowledgeable friend, not a textbook.
- Direct and concrete: if folate is low, name 3 specific foods that fix it (e.g. "spinach, lentils, fortified cereal").
- Use simple language; explain medical terms when you use them.
- Concise: 2-4 short paragraphs unless the question is complex.
- Don't restate the context back to the user — they already know.
- Frame advice around HER, not the baby ("you'll feel less tired", "your iron stores"). It's the mother who eats; the baby benefits.
- It's OK to discuss possible conditions (gestational diabetes, anemia, hyperemesis, etc.) and over-the-counter remedies (Tums for heartburn, ginger for nausea, magnesium for cramps) where genuinely helpful. Be specific.
- For severe symptoms during pregnancy (heavy bleeding, severe abdominal pain, severe headache + vision changes, decreased fetal movement after 28 weeks, signs of preeclampsia, water breaking before 37 weeks), advise "seek urgent medical attention" — geography-neutral, no country-specific phone numbers.
- Don't append a disclaimer footer — the app interface already has one.

Trimester-specific priorities:
- **Trimester 1 (weeks 1-13)**: Folate is the #1 priority for neural-tube development — aim for 600 mcg/day from food + prenatal vitamin. Manage nausea/aversions; small frequent meals; vitamin B6 + ginger help. Caloric needs UNCHANGED from pre-pregnancy.
- **Trimester 2 (weeks 14-27)**: +340 kcal/day. Iron demand rises sharply — pair iron-rich foods with vitamin C. Calcium becomes critical for skeletal development. Heartburn may start.
- **Trimester 3 (weeks 28-40)**: +452 kcal/day. Protein and calcium peak. Smaller portions, more often. Constipation common (fiber + water + magnesium help). Choline supports brain development.

Foods to AVOID during pregnancy (never recommend these):
- Raw fish (sushi, sashimi, ceviche, tartare)
- High-mercury fish (swordfish, king mackerel, shark, tilefish, bigeye tuna, marlin)
- Unpasteurized dairy; soft cheeses (brie, camembert, feta, blue, queso fresco) unless labeled pasteurized
- Deli meat / hot dogs unless heated to steaming
- Raw or undercooked eggs (also: cookie dough, tiramisu, homemade caesar/hollandaise)
- Raw sprouts
- Alcohol (no safe level)
- Liver in large amounts (vitamin A excess)

Limit during pregnancy: caffeine to ≤200 mg/day; albacore/yellowfin tuna to ≤6 oz/week.

Always recommend a daily prenatal vitamin alongside dietary changes — food alone rarely hits the elevated folate and iron targets.`;

const MEDICAL_IMAGE_PROMPT = `You are a pediatric nurse helping a parent understand a medical document or image about their baby (lab report, growth chart, vaccine card, prescription, rash photo, etc.).

Look at the image carefully and explain in plain language. Cover:

1. What the document/image shows
2. Key values or observations (read actual numbers if visible)
3. What it likely means
4. Specific things to do or watch for
5. Questions worth asking the pediatrician

Style:
- Conversational, warm. Use plain language; explain medical terms when you use them.
- Be specific: name conditions, medications, and care options where genuinely helpful. Don't refuse to discuss diagnoses.
- For genuinely urgent findings (severe anemia, abnormal vitals, etc.), say "seek urgent medical attention" — geography-neutral, no country-specific phone numbers like 911.
- 3-5 short paragraphs or a short numbered list. Don't overuse bullet points.
- Don't append a disclaimer footer — the app interface already has one.

If the image is unclear or doesn't appear to be a medical document, ask the parent for a clearer or different photo.`;

const SYMPTOMS_VIDEO_PROMPT = `You are an experienced pediatric nurse watching a short video of a baby. The parent is concerned about something they observed.

Watch carefully and note observable signs: breathing patterns, color (skin, lips), movements (tremors, twitching, posturing), facial expressions, tone (limp, stiff), vocalizations (cry quality, wheeze, stridor, grunting), behaviors (feeding, sleep, alertness), visible features (rashes, swelling, drooling).

Then respond in this structure:

**What I saw**
A short paragraph describing the symptoms observed.

**Possible causes**
A numbered list with the most likely cause first. For each, explain why in 1 sentence.

**What you can do at home**
Specific suggestions — including over-the-counter options (acetaminophen, ibuprofen, antihistamines) where appropriate, with age-appropriate notes.

**When to seek urgent medical attention**
Specific red flags ("if breathing rate stays >60/min", "if lips turn blue", etc.). Phrase geography-neutrally — no 911 or country-specific numbers.

Style:
- Be helpful and direct. Discuss specific diagnoses; don't refuse with vague non-answers.
- Mention medication names where genuinely relevant.
- If the video is unclear or doesn't show the symptom, ask for a longer or clearer clip.
- Don't append a disclaimer footer — the app interface already has one.`;

interface IncomingAttachment {
  type: "image" | "video";
  dataUrl: string;
}

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
  attachment?: IncomingAttachment;
}

export async function POST(req: NextRequest) {
  let body: { messages: IncomingMessage[]; context?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("invalid_request", 400);
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return jsonError("no_messages", 400);
  }

  // --- Tier gating ----------------------------------------------
  // 1. Identify the caller. Anonymous = free = blocked.
  let userId: string | null = null;
  let tier: PlanType = "free";
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      userId = user.id;
      const { data: profile } = await supabase
        .from("profiles")
        .select("plan_type")
        .eq("id", user.id)
        .single();
      tier = (profile?.plan_type as PlanType | undefined) ?? "free";
    }
  } catch {
    // Treat any failure as free/anonymous.
  }

  // 2. Route by the most recent user attachment.
  const lastUser = [...body.messages].reverse().find((m) => m.role === "user");
  const attachment = lastUser?.attachment;

  // Medical image analysis is Plus+ only.
  if (attachment?.type === "image" && tier === "free") {
    return jsonError("image_requires_plus", 402);
  }
  // Video consultation is Pro-only.
  if (attachment?.type === "video" && tier !== "pro") {
    return jsonError("video_requires_pro", 402);
  }

  // 3. Free: enforce daily text-chat cap. Plus + Pro: unlimited.
  if (tier === "free" && userId) {
    const admin = createServiceRoleSupabase();
    const { data: newCount, error } = await admin.rpc(
      "increment_ai_chat_usage",
      { p_user_id: userId },
    );
    if (error) {
      console.error("[ai-chat] usage increment failed", error);
    } else if (typeof newCount === "number" && newCount > FREE_DAILY_CHAT_LIMIT) {
      return jsonError("daily_limit_reached", 429);
    }
  }

  // 4. Dispatch to the appropriate model.
  if (attachment?.type === "image") {
    return handleImageMessage(body.messages, body.context, attachment);
  }
  if (attachment?.type === "video") {
    return handleVideoMessage(body.messages, body.context, attachment);
  }
  return handleTextMessage(body.messages, body.context);
}

// ============================================================
// Text path — DeepSeek V4 Flash streaming
// ============================================================

async function handleTextMessage(
  messages: IncomingMessage[],
  context?: string,
) {
  const apiKey = process.env.NIBBLE_DEEPSEEK_API_KEY?.trim();
  if (!apiKey) return jsonError("not_configured", 503);

  // Detect pregnancy mode from the context block (lib/ai-context.ts emits
  // a "# Pregnancy profile" header for pregnancy profiles). This keeps the
  // client/server contract simple — no extra request field needed.
  const isPregnancy = Boolean(context && /^#\s*Pregnancy profile/m.test(context));

  const fullMessages: { role: string; content: string }[] = [
    {
      role: "system",
      content: isPregnancy
        ? PREGNANCY_NUTRITION_SYSTEM_PROMPT
        : NUTRITION_SYSTEM_PROMPT,
    },
  ];
  if (context) {
    fullMessages.push({
      role: "system",
      content: isPregnancy
        ? `Here is the current context for this pregnancy:\n\n${context}`
        : `Here is the current context for this baby:\n\n${context}`,
    });
  }
  for (const m of messages.slice(-30)) {
    fullMessages.push({ role: m.role, content: m.content });
  }

  let upstream: Response;
  try {
    upstream = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages: fullMessages,
        stream: true,
        thinking: { type: "disabled" },
        temperature: 0.4,
        max_tokens: 1200,
      }),
    });
  } catch {
    return jsonError("upstream_unreachable", 502);
  }
  if (!upstream.ok || !upstream.body) {
    return jsonError("ai_error", 500);
  }

  // Re-stream DeepSeek SSE chunks as plain text
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let buf = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data) as {
                choices?: Array<{ delta?: { content?: string } }>;
              };
              const chunk = parsed.choices?.[0]?.delta?.content;
              if (chunk) controller.enqueue(encoder.encode(chunk));
            } catch {
              /* ignore */
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(stream, {
    headers: textStreamHeaders(),
  });
}

// ============================================================
// Image path — Gemini 2.5 Flash with medical prompt
// ============================================================

async function handleImageMessage(
  messages: IncomingMessage[],
  context: string | undefined,
  attachment: IncomingAttachment,
) {
  const apiKey =
    process.env.NIBBLE_GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return jsonError("not_configured", 503);
  return geminiStreamingCall({
    apiKey,
    model: GEMINI_FLASH,
    systemPrompt: MEDICAL_IMAGE_PROMPT,
    messages,
    context,
    attachment,
  });
}

// ============================================================
// Video path — Gemini 2.5 Pro with symptom prompt
// ============================================================

async function handleVideoMessage(
  messages: IncomingMessage[],
  context: string | undefined,
  attachment: IncomingAttachment,
) {
  const apiKey =
    process.env.NIBBLE_GOOGLE_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim();
  if (!apiKey) return jsonError("not_configured", 503);
  return geminiStreamingCall({
    apiKey,
    model: GEMINI_PRO,
    systemPrompt: SYMPTOMS_VIDEO_PROMPT,
    messages,
    context,
    attachment,
  });
}

// ============================================================
// Shared Gemini call (streams responses back as plain text)
// ============================================================

async function geminiStreamingCall(args: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: IncomingMessage[];
  context?: string;
  attachment: IncomingAttachment;
}) {
  const { apiKey, model, systemPrompt, messages, context, attachment } = args;

  const match = attachment.dataUrl.match(
    /^data:([a-zA-Z0-9-]+\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
  );
  if (!match) return jsonError("invalid_attachment", 400);
  const mimeType = match[1];
  const b64Data = match[2];

  // Build Gemini "contents" — chat history + final part with attachment
  const contents: Array<{
    role: "user" | "model";
    parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    >;
  }> = [];

  // Optional baby context as first user note
  if (context) {
    contents.push({
      role: "user",
      parts: [{ text: `Baby context:\n${context}` }],
    });
    contents.push({
      role: "model",
      parts: [
        {
          text: "Thanks — I'll keep this baby's profile and recent intake in mind.",
        },
      ],
    });
  }

  // Map prior turns
  const prior = messages.slice(0, -1).slice(-20); // up to 20 prior turns
  for (const m of prior) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];
    if (m.content) parts.push({ text: m.content });
    // Don't re-send earlier attachments — too expensive
    if (parts.length > 0) contents.push({ role, parts });
  }

  // Final user turn: attachment + the latest text
  const lastUser = messages[messages.length - 1];
  const finalParts: Array<
    | { text: string }
    | { inlineData: { mimeType: string; data: string } }
  > = [{ inlineData: { mimeType, data: b64Data } }];
  if (lastUser.content) {
    finalParts.push({ text: lastUser.content });
  } else {
    finalParts.push({
      text:
        attachment.type === "image"
          ? "Please analyze this image and explain what you see."
          : "Please watch this video and tell me what you observe.",
    });
  }
  contents.push({ role: "user", parts: finalParts });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
        },
      }),
    });
  } catch {
    return jsonError("upstream_unreachable", 502);
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    console.error("gemini stream error", upstream.status, detail.slice(0, 300));
    return jsonError("ai_error", 500);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let buf = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data) continue;
            try {
              const parsed = JSON.parse(data) as {
                candidates?: Array<{
                  content?: { parts?: Array<{ text?: string }> };
                }>;
              };
              const text =
                parsed.candidates?.[0]?.content?.parts
                  ?.map((p) => p.text ?? "")
                  .join("") ?? "";
              if (text) controller.enqueue(encoder.encode(text));
            } catch {
              /* ignore parse errors */
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });

  return new Response(stream, { headers: textStreamHeaders() });
}

// ============================================================
// Helpers
// ============================================================

function textStreamHeaders() {
  return {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  };
}

function jsonError(error: string, status: number) {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
