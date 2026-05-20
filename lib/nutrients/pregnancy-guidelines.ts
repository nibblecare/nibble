import type { NutrientGoals, NutrientKey, PregnancyTrimester } from "../types";

/**
 * Daily nutrient targets during pregnancy.
 *
 * Source: WHO + IOM (Institute of Medicine) joint recommendations for a
 * healthy singleton pregnancy in an adult woman (≥19 years). Constants
 * adopted by the AAP, ACOG, and major prenatal-nutrition guidelines.
 *
 * Energy uplift over a ~2000 kcal baseline:
 *   - Trimester 1: +0 kcal/day (no extra calories needed)
 *   - Trimester 2: +340 kcal/day
 *   - Trimester 3: +452 kcal/day
 *
 * Protein:
 *   - T1: 71 g (no uplift over non-pregnant baseline)
 *   - T2/T3: 91 g (+21 g/day for fetal tissue growth)
 *
 * Micronutrients: most are constant across trimesters at the elevated
 * pregnancy DRI (folate 600 mcg, iron 27 mg, calcium 1000 mg, etc.).
 *
 * Note: this is for *tracking* purposes only — pregnant users should
 * follow guidance from their OB, midwife, or registered dietitian. The
 * persistent disclaimer in the app footer covers this.
 */
const PREGNANCY_GUIDELINES: Record<PregnancyTrimester, NutrientGoals> = {
  1: {
    calories: 2000,
    protein: 71,
    carbs: 175,
    fat: 60,
    fiber: 28,
    water: 3000,
    vitaminA: 770,
    vitaminC: 85,
    vitaminD: 15,
    vitaminB6: 1.9,
    vitaminB12: 2.6,
    riboflavin: 1.4,
    folate: 600,
    iron: 27,
    zinc: 11,
    calcium: 1000,
  },
  2: {
    calories: 2340,
    protein: 91,
    carbs: 175,
    fat: 60,
    fiber: 28,
    water: 3000,
    vitaminA: 770,
    vitaminC: 85,
    vitaminD: 15,
    vitaminB6: 1.9,
    vitaminB12: 2.6,
    riboflavin: 1.4,
    folate: 600,
    iron: 27,
    zinc: 11,
    calcium: 1000,
  },
  3: {
    calories: 2452,
    protein: 91,
    carbs: 175,
    fat: 60,
    fiber: 28,
    water: 3000,
    vitaminA: 770,
    vitaminC: 85,
    vitaminD: 15,
    vitaminB6: 1.9,
    vitaminB12: 2.6,
    riboflavin: 1.4,
    folate: 600,
    iron: 27,
    zinc: 11,
    calcium: 1000,
  },
};

/**
 * Most-monitored nutrients during pregnancy, in priority order. These are
 * the ones obstetric guidelines emphasize because deficiencies have
 * measurable fetal-development consequences.
 */
export const PREGNANCY_PROBLEM_NUTRIENTS: NutrientKey[] = [
  "folate",      // neural tube development (critical T1)
  "iron",        // doubled blood volume → high deficiency rates
  "calcium",     // fetal skeletal development
  "vitaminD",    // bone development, immune support
  "vitaminB12",  // critical for vegetarian/vegan mothers
  "protein",     // tissue growth (T2/T3)
];

export const TRIMESTER_LABELS: Record<PregnancyTrimester, string> = {
  1: "First trimester (weeks 1–13)",
  2: "Second trimester (weeks 14–27)",
  3: "Third trimester (weeks 28–40)",
};

/** One-line, trimester-specific guidance shown under the dashboard header. */
export const PREGNANCY_NOTES: Record<PregnancyTrimester, string> = {
  1: "Folate is critical now for neural tube development. Aim for 600 mcg/day from food + prenatal vitamin.",
  2: "Caloric needs rise ~340 kcal/day. Iron demand climbs sharply — pair iron-rich foods with vitamin C.",
  3: "Caloric needs ~452 kcal/day above baseline. Calcium and protein support late fetal growth.",
};

/** Compute the trimester for a given gestational week. */
export function trimesterFromWeeks(weeks: number): PregnancyTrimester {
  if (weeks < 14) return 1;
  if (weeks < 28) return 2;
  return 3;
}

/**
 * Look up the daily nutrient targets for a given gestational age.
 *
 * Mirrors the `getGuidelinesForAge` API so consumers can branch on
 * pregnancy mode without learning a new signature.
 */
export function getGuidelinesForPregnancy(
  weeksGestation: number,
  customGoals?: Partial<NutrientGoals>,
): NutrientGoals {
  const trimester = trimesterFromWeeks(weeksGestation);
  const base = PREGNANCY_GUIDELINES[trimester];
  if (!customGoals) return base;
  return { ...base, ...customGoals };
}
