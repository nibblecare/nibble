import type { FoodEntry, GrowthEntry, UserProfile } from "./types";
import {
  addTotals,
  emptyTotals,
  getGuidelinesForAge,
  NUTRIENT_LABELS,
  NUTRIENT_UNITS,
} from "./nutrients/guidelines";
import { ageInMonths, formatBabyAge } from "./utils";

/**
 * Build a structured context string the AI uses to personalize answers.
 * Includes baby profile, today's logged foods + nutrient totals vs targets,
 * recent growth measurements, and the last 7 days of intake summary.
 */
export function buildAiContext(
  user: UserProfile,
  allFoods: FoodEntry[],
  growth: GrowthEntry[],
  todayDate: string,
): string {
  const months = ageInMonths(user.baby.birthdate);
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

  const feedingStage =
    months < 6
      ? "EXCLUSIVE MILK FEEDING STAGE (under 6 months). This baby must only receive breastmilk or infant formula. Do NOT suggest any solid foods, purees, cereals, water, juice, or cow's milk. WHO daily nutrient targets below DO NOT apply yet — they exist only for reference once complementary feeding begins at 6 months. If the parent asks about feeding, the answer is breastmilk or formula on demand."
      : months < 12
        ? "COMPLEMENTARY FEEDING STAGE (6–12 months). Continue breastmilk/formula plus age-appropriate solids. Avoid honey, cow's milk as a drink, added salt/sugar, and choking hazards."
        : "TODDLER STAGE (12+ months). Standard age-appropriate foods. Still avoid whole nuts, popcorn, and hard candy under age 4.";

  return `# Baby profile
Name: ${user.baby.name || "(unnamed)"}
Age: ${formatBabyAge(user.baby.birthdate)} (${months} months)
Sex: ${user.baby.sex}
Allergies: ${user.baby.allergies.length ? user.baby.allergies.join(", ") : "none recorded"}
Dietary restrictions: ${user.baby.dietaryRestrictions.length ? user.baby.dietaryRestrictions.join(", ") : "none"}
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
