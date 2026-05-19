/**
 * Choking hazards: foods inappropriate for babies under a certain age.
 * Sources: AAP, CDC.
 */
export const CHOKING_HAZARD_RULES: Array<{
  pattern: RegExp;
  minMonths: number;
  reason: string;
}> = [
  { pattern: /\b(whole grape|grapes whole)\b/i, minMonths: 48, reason: "Whole grapes are a choking hazard until 4y — slice lengthwise" },
  { pattern: /\bhot dog\b/i, minMonths: 48, reason: "Hot dogs are a choking hazard — slice lengthwise" },
  { pattern: /\b(nuts?|peanut)\b/i, minMonths: 48, reason: "Whole nuts are a choking hazard until 4y" },
  { pattern: /\bpopcorn\b/i, minMonths: 48, reason: "Popcorn is a choking hazard until 4y" },
  { pattern: /\b(hard candy|lollipop)\b/i, minMonths: 48, reason: "Hard candy is a choking hazard" },
  { pattern: /\bmarshmallow\b/i, minMonths: 36, reason: "Marshmallows are a choking hazard" },
  { pattern: /\bhoney\b/i, minMonths: 12, reason: "Honey is unsafe under 12 months (botulism risk)" },
  { pattern: /\bcow.{0,5}milk\b/i, minMonths: 12, reason: "Cow's milk should not be a primary drink before 12 months" },
];

export function getChokingHazard(
  foodName: string,
): { minMonths: number; reason: string } | null {
  for (const rule of CHOKING_HAZARD_RULES) {
    if (rule.pattern.test(foodName)) {
      return { minMonths: rule.minMonths, reason: rule.reason };
    }
  }
  return null;
}

export function isAgeAppropriate(
  babyAgeMonths: number,
  food: { chokingHazardForUnder?: number; ageAppropriate?: { min: number } },
): { appropriate: boolean; warning?: string } {
  if (food.chokingHazardForUnder && babyAgeMonths < food.chokingHazardForUnder) {
    return {
      appropriate: false,
      warning: `Not recommended under ${food.chokingHazardForUnder} months`,
    };
  }
  if (food.ageAppropriate && babyAgeMonths < food.ageAppropriate.min) {
    return {
      appropriate: false,
      warning: `Recommended for ${food.ageAppropriate.min}+ months`,
    };
  }
  return { appropriate: true };
}
