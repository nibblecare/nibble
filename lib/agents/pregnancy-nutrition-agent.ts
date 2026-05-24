/**
 * Proactive pregnancy nutrition agent.
 *
 * Runs server-side (daily cron job, never in the browser). Given a
 * pregnant user's recent food log, identifies nutritional gaps and
 * generates a personalized push-notification payload.
 *
 * The agent is deterministic for gap detection (threshold-based,
 * trimester-aware) and only calls the AI model for the
 * recommendation text — keeping it cheap, fast, and predictable.
 */

import type {
  BabyProfile,
  FoodEntry,
  NutrientKey,
  NutrientTotals,
  UserProfile,
} from "../types";
import {
  addTotals,
  emptyTotals,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
} from "../nutrients/guidelines";
import {
  getGuidelinesForPregnancy,
  PREGNANCY_PROBLEM_NUTRIENTS,
  trimesterFromWeeks,
} from "../nutrients/pregnancy-guidelines";
import { gestationalWeeks } from "../utils";

export type GapPriority = "critical" | "high" | "medium";

export interface PregnancyNutritionGap {
  nutrient: NutrientKey;
  label: string;
  unit: string;
  current: number;
  target: number;
  percentOfTarget: number;
  priority: GapPriority;
  isPriorityNutrient: boolean;
}

export interface PregnancyAgentResult {
  /** True iff at least one gap meets the alert threshold. */
  hasGaps: boolean;
  /** Sorted: critical → high → medium, priority nutrients first. */
  gaps: PregnancyNutritionGap[];
  /** Gestational week at time of analysis. */
  weeks: number;
  trimester: 1 | 2 | 3;
  /** Short title for push notification — already wrapped in baby's voice. */
  notificationTitle: string;
  /** Body for push notification (≤120 chars). */
  notificationBody: string;
  /** Longer recommendation text shown on dashboard. */
  recommendation: string;
  /** Reason code for the audit trail. */
  reason: string;
}

const PRIORITY_RANK: Record<GapPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
};

/** Decide severity from how far below target the intake is. */
function severityFor(percentOfTarget: number): GapPriority {
  if (percentOfTarget < 40) return "critical";
  if (percentOfTarget < 60) return "high";
  return "medium";
}

/**
 * Aggregate a list of food entries into a single nutrient total.
 */
export function sumIntake(foods: FoodEntry[]): NutrientTotals {
  return foods.reduce((acc, f) => addTotals(acc, f.nutrition), emptyTotals());
}

/**
 * Run the deterministic gap analysis. No AI call — pure math against
 * the trimester targets in lib/nutrients/pregnancy-guidelines.ts.
 */
export function detectGaps(
  user: UserProfile,
  baby: BabyProfile,
  foodsYesterday: FoodEntry[],
  alertThreshold: number,
): {
  gaps: PregnancyNutritionGap[];
  weeks: number;
  trimester: 1 | 2 | 3;
} {
  const weeks = gestationalWeeks({
    dueDate: baby.dueDate,
    lmp: baby.lastMenstrualPeriod,
  });
  const trimester = trimesterFromWeeks(weeks);
  const goals = getGuidelinesForPregnancy(weeks, user.customGoals);
  const totals = sumIntake(foodsYesterday);

  const gaps: PregnancyNutritionGap[] = [];
  for (const key of Object.keys(goals) as NutrientKey[]) {
    const target = goals[key];
    if (target <= 0) continue;
    const current = totals[key] ?? 0;
    const pct = Math.round((current / target) * 100);
    if (pct >= alertThreshold) continue;
    gaps.push({
      nutrient: key,
      label: NUTRIENT_LABELS[key],
      unit: NUTRIENT_UNITS[key],
      current: Math.round(current * 10) / 10,
      target,
      percentOfTarget: pct,
      priority: severityFor(pct),
      isPriorityNutrient: PREGNANCY_PROBLEM_NUTRIENTS.includes(key),
    });
  }

  // Sort: priority nutrients first, then by severity, then by lowest %
  gaps.sort((a, b) => {
    if (a.isPriorityNutrient !== b.isPriorityNutrient) {
      return a.isPriorityNutrient ? -1 : 1;
    }
    if (a.priority !== b.priority) {
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    return a.percentOfTarget - b.percentOfTarget;
  });

  return { gaps, weeks, trimester };
}

/**
 * Compose the push notification text without an AI call. We fall back
 * to this when the AI is unavailable, and use it as a baseline the AI
 * can elaborate on for the dashboard recommendation.
 */
function composeFallbackMessage(
  baby: BabyProfile,
  gaps: PregnancyNutritionGap[],
  trimester: 1 | 2 | 3,
): { title: string; body: string; recommendation: string } {
  const top = gaps[0];
  if (!top) {
    return {
      title: "All on track yesterday",
      body: "Nutrition looked balanced — keep going.",
      recommendation: "Your intake hit the trimester targets yesterday. Keep the variety up.",
    };
  }
  const who = baby.name?.trim() || "Baby";
  const trimesterCue =
    trimester === 1
      ? "Folate matters most right now."
      : trimester === 2
        ? "Iron demand is climbing this trimester."
        : "Calcium and protein support late growth.";

  return {
    title: `${who}: low ${top.label.toLowerCase()} yesterday`,
    body: `${top.label} was at ${top.percentOfTarget}% of target. ${trimesterCue}`,
    recommendation: gaps
      .slice(0, 3)
      .map(
        (g) =>
          `${g.label}: ${g.current}${g.unit} / ${g.target}${g.unit} (${g.percentOfTarget}% of target)`,
      )
      .join("\n"),
  };
}

/**
 * Call DeepSeek to turn the gap data into a short, warm
 * baby-voice message. Falls back to a deterministic template on
 * any error so the cron job never fails purely because the AI
 * is down.
 */
async function generateAiMessage(
  baby: BabyProfile,
  gaps: PregnancyNutritionGap[],
  trimester: 1 | 2 | 3,
  weeks: number,
): Promise<{ title: string; body: string; recommendation: string } | null> {
  const apiKey = process.env.NIBBLE_DEEPSEEK_API_KEY?.trim();
  if (!apiKey || gaps.length === 0) return null;

  const gapSummary = gaps
    .slice(0, 4)
    .map(
      (g) =>
        `${g.label}: ${g.current}${g.unit} / ${g.target}${g.unit} (${g.percentOfTarget}%, ${g.priority})`,
    )
    .join("\n");

  const systemPrompt = `You are a warm, encouraging prenatal nutrition assistant writing a short push notification to a pregnant mother.

Return STRICT JSON with three string fields (no markdown):
{
  "title": "string — ≤45 chars, friendly headline, may include the baby's name if provided",
  "body": "string — ≤110 chars, mention the #1 low nutrient and ONE specific food that fixes it",
  "recommendation": "string — 2 short sentences (≤200 chars total) suitable for an in-app card, naming 2-3 concrete foods + an encouraging close"
}

Voice: warm, never alarming, never preachy. Never use 'should'. Never name a model. Never use emoji except a single 🥬-style food emoji in the body. Do not mention specific brands.`;

  const userContent = `Mother's pregnancy: week ${weeks}, trimester ${trimester}${baby.name ? `, baby's name: ${baby.name}` : ""}.

Yesterday's nutrient gaps (priority first):
${gapSummary}

Write a notification that highlights the most important gap and one concrete food (or food category) she can add today to close it.`;

  try {
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "deepseek-v4-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 300,
      }),
    });
    if (!res.ok) {
      console.error(
        "[pregnancy-agent] deepseek error",
        res.status,
        (await res.text()).slice(0, 200),
      );
      return null;
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content ?? "";
    if (!text) return null;
    const parsed = JSON.parse(text) as {
      title?: string;
      body?: string;
      recommendation?: string;
    };
    if (!parsed.title || !parsed.body || !parsed.recommendation) return null;
    return {
      title: parsed.title.slice(0, 60),
      body: parsed.body.slice(0, 140),
      recommendation: parsed.recommendation.slice(0, 280),
    };
  } catch (err) {
    console.error("[pregnancy-agent] ai message failed", err);
    return null;
  }
}

/**
 * Top-level entry point used by the cron job. Returns a full result
 * even when no gaps are detected (so the audit row can record the
 * "no gaps → no notification" reasoning).
 */
export async function analyzePregnancyNutrition(
  user: UserProfile,
  baby: BabyProfile,
  foodsYesterday: FoodEntry[],
  alertThreshold = 70,
): Promise<PregnancyAgentResult> {
  const { gaps, weeks, trimester } = detectGaps(
    user,
    baby,
    foodsYesterday,
    alertThreshold,
  );

  const hasGaps = gaps.length > 0;

  // No gaps OR no food logged at all → don't bother the AI; the
  // fallback copy is friendly enough and we save a request.
  if (!hasGaps || foodsYesterday.length === 0) {
    const fallback = composeFallbackMessage(baby, gaps, trimester);
    return {
      hasGaps,
      gaps,
      weeks,
      trimester,
      notificationTitle: fallback.title,
      notificationBody: fallback.body,
      recommendation: fallback.recommendation,
      reason: foodsYesterday.length === 0 ? "no_meals_logged" : "no_gaps",
    };
  }

  const ai = await generateAiMessage(baby, gaps, trimester, weeks);
  const fallback = composeFallbackMessage(baby, gaps, trimester);
  const top = gaps[0]!;
  const reason = `${top.nutrient}_${top.priority}`;

  return {
    hasGaps,
    gaps,
    weeks,
    trimester,
    notificationTitle: ai?.title ?? fallback.title,
    notificationBody: ai?.body ?? fallback.body,
    recommendation: ai?.recommendation ?? fallback.recommendation,
    reason,
  };
}
