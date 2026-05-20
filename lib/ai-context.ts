import {
  hasPregnancyData,
  type BabyProfile,
  type FoodEntry,
  type GrowthEntry,
  type UserProfile,
} from "./types";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
} from "./nutrients/guidelines";
import {
  getGuidelinesForPregnancy,
  PREGNANCY_NOTES,
  PREGNANCY_PROBLEM_NUTRIENTS,
  trimesterFromWeeks,
  TRIMESTER_LABELS,
} from "./nutrients/pregnancy-guidelines";
import {
  ageInMonths,
  formatBabyAge,
  formatGestationalAge,
  gestationalWeeks,
} from "./utils";

/**
 * Build a structured context string the AI uses to personalize answers.
 *
 * Branches internally based on the active profile:
 *   - Baby mode      → buildBabyAiContext (existing behavior)
 *   - Pregnancy mode → buildPregnancyAiContext (prenatal nutrition framing)
 *
 * Callers (`app/ai/page.tsx`, `app/api/ai/daily-summary/route.ts`) don't
 * need to know which mode is active.
 */
export function buildAiContext(
  user: UserProfile,
  baby: BabyProfile,
  allFoods: FoodEntry[],
  growth: GrowthEntry[],
  todayDate: string,
): string {
  if (hasPregnancyData(baby)) {
    return buildPregnancyAiContext(user, baby, allFoods, todayDate);
  }
  return buildBabyAiContext(user, baby, allFoods, growth, todayDate);
}

// ============================================================
// Baby mode (post-birth) — existing behavior
// ============================================================

function buildBabyAiContext(
  user: UserProfile,
  baby: BabyProfile,
  allFoods: FoodEntry[],
  growth: GrowthEntry[],
  todayDate: string,
): string {
  const months = ageInMonths(baby.birthdate);
  const goals = getGuidelinesForAge(months, user.customGoals);
  const todayFoods = allFoods.filter((f) => f.date === todayDate);
  const todayTotals = todayFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );

  // Compare against daily targets
  const intakeLines: string[] = [];
  const lowNutrients: string[] = [];
  for (const key of Object.keys(goals) as (keyof typeof goals)[]) {
    const target = goals[key];
    const have = todayTotals[key];
    if (target <= 0) continue;
    const pct = Math.round((have / target) * 100);
    intakeLines.push(
      `  - ${NUTRIENT_LABELS[key]}: ${have.toFixed(1)}${NUTRIENT_UNITS[key]} / ${target}${NUTRIENT_UNITS[key]} (${pct}%)`,
    );
    if (pct < 70) lowNutrients.push(NUTRIENT_LABELS[key]);
  }

  // Recent growth
  const recentGrowth = growth.slice().sort(
    (a, b) =>
      new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime(),
  )[0];
  const growthLine = recentGrowth
    ? `Last measurement on ${recentGrowth.measuredAt.split("T")[0]}: ${[
        recentGrowth.weightKg ? `${recentGrowth.weightKg}kg` : null,
        recentGrowth.heightCm ? `${recentGrowth.heightCm}cm` : null,
        recentGrowth.headCircumferenceCm
          ? `${recentGrowth.headCircumferenceCm}cm head`
          : null,
      ]
        .filter(Boolean)
        .join(", ")}`
    : "No growth measurements logged yet.";

  // 7-day summary
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentFoods = allFoods.filter(
    (f) => new Date(f.loggedAt) >= sevenDaysAgo,
  );
  const weeklyTotals = recentFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );
  const weeklyAvgCal = Math.round(weeklyTotals.calories / 7);

  const mealList =
    todayFoods.length > 0
      ? todayFoods
          .map(
            (f) =>
              `  - ${f.name}${f.brand ? ` (${f.brand})` : ""} — ${f.portionLabel}, ${Math.round(f.nutrition.calories)} kcal at ${f.loggedAt.split("T")[1]?.slice(0, 5) ?? "?"}`,
          )
          .join("\n")
      : "  (No meals logged today)";

  const feedingStage =
    months < 6
      ? "EXCLUSIVE MILK FEEDING STAGE (under 6 months). This baby must only receive breastmilk or infant formula. Do NOT suggest any solid foods, purees, cereals, water, juice, or cow's milk. WHO daily nutrient targets below DO NOT apply yet — they exist only for reference once complementary feeding begins at 6 months. If the parent asks about feeding, the answer is breastmilk or formula on demand."
      : months < 12
        ? "COMPLEMENTARY FEEDING STAGE (6–12 months). Continue breastmilk/formula plus age-appropriate solids. Avoid honey, cow's milk as a drink, added salt/sugar, and choking hazards."
        : "TODDLER STAGE (12+ months). Standard age-appropriate foods. Still avoid whole nuts, popcorn, and hard candy under age 4.";

  return `# Baby profile
Name: ${baby.name || "(unnamed)"}
Age: ${formatBabyAge(baby.birthdate)} (${months} months)
Sex: ${baby.sex}
Allergies: ${baby.allergies.length ? baby.allergies.join(", ") : "none recorded"}
Dietary restrictions: ${baby.dietaryRestrictions.length ? baby.dietaryRestrictions.join(", ") : "none"}
Feeding stage: ${feedingStage}

# Growth
${growthLine}

# Today's intake (${todayDate})
Meals logged today:
${mealList}

Nutrient totals vs daily WHO targets:
${intakeLines.join("\n")}

${lowNutrients.length > 0 ? `Currently low (<70% of target): ${lowNutrients.join(", ")}` : "All nutrients on track so far."}

# Last 7 days
${recentFoods.length} meals logged. Avg ~${weeklyAvgCal} kcal/day.
`;
}

// ============================================================
// Pregnancy mode — prenatal nutrition framing
// ============================================================

function buildPregnancyAiContext(
  user: UserProfile,
  baby: BabyProfile,
  allFoods: FoodEntry[],
  todayDate: string,
): string {
  const weeks = gestationalWeeks({
    dueDate: baby.dueDate,
    lmp: baby.lastMenstrualPeriod,
  });
  const trimester = trimesterFromWeeks(weeks);
  const gestLabel = formatGestationalAge({
    dueDate: baby.dueDate,
    lmp: baby.lastMenstrualPeriod,
  });
  const goals = getGuidelinesForPregnancy(weeks, user.customGoals);

  const todayFoods = allFoods.filter((f) => f.date === todayDate);
  const todayTotals = todayFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );

  // Build intake lines vs pregnancy targets. Highlight priority nutrients.
  const intakeLines: string[] = [];
  const lowPriority: string[] = [];
  const lowOther: string[] = [];
  for (const key of Object.keys(goals) as (keyof typeof goals)[]) {
    const target = goals[key];
    const have = todayTotals[key];
    if (target <= 0) continue;
    const pct = Math.round((have / target) * 100);
    const isPriority = PREGNANCY_PROBLEM_NUTRIENTS.includes(key);
    intakeLines.push(
      `  - ${NUTRIENT_LABELS[key]}${isPriority ? " ⚑" : ""}: ${have.toFixed(1)}${NUTRIENT_UNITS[key]} / ${target}${NUTRIENT_UNITS[key]} (${pct}%)`,
    );
    if (pct < 70) {
      if (isPriority) lowPriority.push(NUTRIENT_LABELS[key]);
      else lowOther.push(NUTRIENT_LABELS[key]);
    }
  }

  // 7-day intake summary
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentFoods = allFoods.filter(
    (f) => new Date(f.loggedAt) >= sevenDaysAgo,
  );
  const weeklyTotals = recentFoods.reduce(
    (acc, f) => addTotals(acc, f.nutrition),
    emptyTotals(),
  );
  const weeklyAvgCal = Math.round(weeklyTotals.calories / 7);

  // Today's meals listing
  const mealList =
    todayFoods.length > 0
      ? todayFoods
          .map(
            (f) =>
              `  - ${f.name}${f.brand ? ` (${f.brand})` : ""} — ${f.portionLabel}, ${Math.round(f.nutrition.calories)} kcal at ${f.loggedAt.split("T")[1]?.slice(0, 5) ?? "?"}`,
          )
          .join("\n")
      : "  (No meals logged today)";

  const eddOrLmpLine = baby.dueDate
    ? `Expected due date: ${baby.dueDate}`
    : baby.lastMenstrualPeriod
      ? `Last menstrual period: ${baby.lastMenstrualPeriod}`
      : "No gestational date provided";

  // Pregnancy-specific safety guidance the assistant should respect.
  // (We surface these so it doesn't suggest unsafe foods, even before
  // the dedicated food-warning system is built.)
  const pregnancySafetyNote = `
FOODS TO AVOID OR LIMIT DURING PREGNANCY (do not recommend these):
- Avoid: raw fish / sushi / sashimi / ceviche; high-mercury fish (swordfish, king mackerel, shark, tilefish, bigeye tuna); unpasteurized dairy / soft cheeses unless labeled pasteurized; deli meats / hot dogs unless heated to steaming; raw or undercooked eggs; raw sprouts; alcohol (any amount).
- Limit: caffeine to ≤200 mg/day; albacore/white tuna to ≤6 oz/week; liver (vitamin A excess).
- Encourage: prenatal vitamin daily, especially for folate, iron, and choline. Pair iron with vitamin C. Adequate hydration (~3000 ml/day target).
`.trim();

  const trimesterGuidance = `${TRIMESTER_LABELS[trimester]}: ${PREGNANCY_NOTES[trimester]}`;

  return `# Pregnancy profile
Tracking: ${baby.name || "Pregnancy"}
Gestational age: ${gestLabel} (week ${weeks}, trimester ${trimester})
${eddOrLmpLine}

# Trimester guidance
${trimesterGuidance}

# Today's intake (${todayDate})
Meals logged today:
${mealList}

Nutrient totals vs daily WHO/IOM pregnancy targets (⚑ = priority nutrient):
${intakeLines.join("\n")}

${
  lowPriority.length > 0 || lowOther.length > 0
    ? `Currently low (<70% of target):
${lowPriority.length > 0 ? `  • Priority: ${lowPriority.join(", ")}` : ""}
${lowOther.length > 0 ? `  • Other:    ${lowOther.join(", ")}` : ""}`.trim()
    : "All tracked nutrients are on track so far today."
}

# Last 7 days
${recentFoods.length} meals logged. Avg ~${weeklyAvgCal} kcal/day.

# Safety constraints
${pregnancySafetyNote}
`;
}
