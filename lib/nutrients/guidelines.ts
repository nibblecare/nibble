import type { AgeRange, NutrientGoals, NutrientKey } from "../types";

/**
 * Daily nutrient guidelines for babies and toddlers.
 *
 * Values are aligned with:
 *  - WHO/FAO Joint Expert Consultation on Human Vitamin and Mineral
 *    Requirements (2nd ed., 2004 / updates)
 *  - WHO Complementary Feeding Guidelines (2023 update)
 *  - WHO Child Growth Standards (2006)
 *  - WHO/FAO Energy and Protein Requirements (2007)
 *
 * Vitamin B6, Riboflavin (B2), Folate, Iron, Zinc, Vitamin A, and Calcium
 * are flagged by WHO as the "problem nutrients" for 6–23 month olds —
 * hard to get from breast milk alone, must come from complementary foods.
 *
 * NOT medical advice — for tracking only. Parents should consult their pediatrician.
 */

export const NUTRIENT_LABELS: Record<NutrientKey, string> = {
  calories: "Calories",
  protein: "Protein",
  carbs: "Carbs",
  fat: "Fat",
  fiber: "Fiber",
  water: "Water",
  vitaminA: "Vitamin A",
  vitaminC: "Vitamin C",
  vitaminD: "Vitamin D",
  vitaminB6: "Vitamin B6",
  vitaminB12: "Vitamin B12",
  riboflavin: "Riboflavin (B2)",
  folate: "Folate (B9)",
  iron: "Iron",
  zinc: "Zinc",
  calcium: "Calcium",
};

export const NUTRIENT_UNITS: Record<NutrientKey, string> = {
  calories: "kcal",
  protein: "g",
  carbs: "g",
  fat: "g",
  fiber: "g",
  water: "ml",
  vitaminA: "mcg",
  vitaminC: "mg",
  vitaminD: "mcg",
  vitaminB6: "mg",
  vitaminB12: "mcg",
  riboflavin: "mg",
  folate: "mcg",
  iron: "mg",
  zinc: "mg",
  calcium: "mg",
};

/** WHO "problem nutrients" — flagged as hardest to meet from breast milk alone. */
export const WHO_PROBLEM_NUTRIENTS: NutrientKey[] = [
  "iron",
  "zinc",
  "vitaminA",
  "calcium",
  "vitaminB6",
  "riboflavin",
  "folate",
];

/** Display order on dashboard */
export const NUTRIENT_DISPLAY_ORDER: NutrientKey[] = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "water",
  // WHO problem nutrients (priority)
  "iron",
  "zinc",
  "calcium",
  "vitaminA",
  "vitaminB6",
  "riboflavin",
  "folate",
  // Other tracked
  "vitaminC",
  "vitaminD",
  "vitaminB12",
];

/** Macros shown as ring charts */
export const MACRO_KEYS: NutrientKey[] = ["protein", "carbs", "fat"];

/**
 * Daily targets per age range — values based on WHO/FAO joint recommendations.
 *
 * 0–6m values reflect what an exclusively-breastfed baby gets from breast milk.
 * 6m+ values reflect total daily target (breast milk + complementary foods).
 */
const GUIDELINES: Record<AgeRange, NutrientGoals> = {
  // 0-6 months: WHO recommends exclusive breastfeeding
  "0-6m": {
    calories: 550,
    protein: 9.1,
    carbs: 60,
    fat: 31,
    fiber: 0,
    water: 700,
    vitaminA: 375,
    vitaminC: 30,
    vitaminD: 10,
    vitaminB6: 0.1,
    vitaminB12: 0.4,
    riboflavin: 0.3,
    folate: 80,
    iron: 0.27,
    zinc: 2,
    calcium: 200,
  },
  // 6-12 months: WHO complementary feeding starts; iron, zinc, B-vitamins critical
  "6-12m": {
    calories: 750,
    protein: 11,
    carbs: 95,
    fat: 30,
    fiber: 5,
    water: 800,
    vitaminA: 400,
    vitaminC: 30,
    vitaminD: 10,
    vitaminB6: 0.3,
    vitaminB12: 0.5,
    riboflavin: 0.4,
    folate: 80,
    iron: 11,
    zinc: 3,
    calcium: 260,
  },
  // 1-3 years (WHO/FAO)
  "1-3y": {
    calories: 1000,
    protein: 13,
    carbs: 130,
    fat: 35,
    fiber: 19,
    water: 1300,
    vitaminA: 400,
    vitaminC: 30,
    vitaminD: 15,
    vitaminB6: 0.5,
    vitaminB12: 0.9,
    riboflavin: 0.5,
    folate: 150,
    iron: 5.8,
    zinc: 4.1,
    calcium: 500,
  },
  // 3-5 years (WHO/FAO)
  "3-5y": {
    calories: 1400,
    protein: 19,
    carbs: 130,
    fat: 45,
    fiber: 25,
    water: 1700,
    vitaminA: 450,
    vitaminC: 30,
    vitaminD: 15,
    vitaminB6: 0.6,
    vitaminB12: 1.2,
    riboflavin: 0.6,
    folate: 200,
    iron: 6.3,
    zinc: 4.8,
    calcium: 600,
  },
  // 5-8 years (WHO/FAO)
  "5-8y": {
    calories: 1600,
    protein: 19,
    carbs: 130,
    fat: 50,
    fiber: 25,
    water: 1700,
    vitaminA: 500,
    vitaminC: 30,
    vitaminD: 15,
    vitaminB6: 0.6,
    vitaminB12: 1.8,
    riboflavin: 0.6,
    folate: 200,
    iron: 8.9,
    zinc: 5.6,
    calcium: 700,
  },
};

export function getAgeRange(ageMonths: number): AgeRange {
  if (ageMonths < 6) return "0-6m";
  if (ageMonths < 12) return "6-12m";
  if (ageMonths < 36) return "1-3y";
  if (ageMonths < 60) return "3-5y";
  return "5-8y";
}

export const AGE_RANGE_LABELS: Record<AgeRange, string> = {
  "0-6m": "0–6 months",
  "6-12m": "6–12 months",
  "1-3y": "1–3 years",
  "3-5y": "3–5 years",
  "5-8y": "5–8 years",
};

/** WHO feeding guidance, age-specific. */
export const WHO_FEEDING_NOTES: Record<AgeRange, string> = {
  "0-6m": "Exclusive breastfeeding recommended for 6 months. Infant formula is a suitable substitute if breastfeeding isn't possible. No water, juice, cow's milk, or solids yet.",
  "6-12m": "Continue breastfeeding + 2–3 meals/day of complementary foods. Iron-rich foods daily.",
  "1-3y": "Continue breastfeeding up to 2y+. 3–4 meals/day + 1–2 healthy snacks.",
  "3-5y": "Family foods with diverse food groups. 3 meals + 1–2 snacks.",
  "5-8y": "Balanced diet across all food groups.",
};

export function getGuidelinesForAge(
  ageMonths: number,
  customGoals?: Partial<NutrientGoals>,
): NutrientGoals {
  const range = getAgeRange(ageMonths);
  const base = GUIDELINES[range];
  if (!customGoals) return base;
  return { ...base, ...customGoals };
}

export function getAllGuidelines(): Record<AgeRange, NutrientGoals> {
  return GUIDELINES;
}

export function emptyTotals(): NutrientGoals {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    water: 0,
    vitaminA: 0,
    vitaminC: 0,
    vitaminD: 0,
    vitaminB6: 0,
    vitaminB12: 0,
    riboflavin: 0,
    folate: 0,
    iron: 0,
    zinc: 0,
    calcium: 0,
  };
}

export function addTotals(
  a: NutrientGoals,
  b: NutrientGoals,
): NutrientGoals {
  const result = emptyTotals();
  for (const key of Object.keys(result) as NutrientKey[]) {
    result[key] = (a[key] ?? 0) + (b[key] ?? 0);
  }
  return result;
}

export function scaleTotals(
  totals: NutrientGoals,
  factor: number,
): NutrientGoals {
  const result = emptyTotals();
  for (const key of Object.keys(result) as NutrientKey[]) {
    result[key] = (totals[key] ?? 0) * factor;
  }
  return result;
}
