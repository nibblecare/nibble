import type { FoodSearchResult, NutrientTotals } from "../types";
import { cleanFoodName, dedupKey, relevanceScore } from "../food-name";

/**
 * USDA FoodData Central search wrapper.
 *
 * - Free key (recommended): https://fdc.nal.usda.gov/api-key-signup.html
 * - Without a key, falls back to DEMO_KEY (30 req/hr per IP — fine for testing).
 *
 * Heavy cleanup pass:
 *   - Title-case yelling names ("AVOCADO" → "Avocado")
 *   - Strip duplicate comma segments ("X Chunks, X" → "X Chunks")
 *   - Filter out entries with no calorie data
 *   - Sort by USDA dataType quality (Foundation > SR Legacy > Survey > Branded)
 *   - Dedupe near-identical entries (California / Florida / Hass avocado → one)
 *   - Rank by query relevance, cap per source
 */

// Common USDA nutrient IDs we map into our NutrientTotals shape
const NUTRIENT_IDS = {
  calories: 1008,
  protein: 1003,
  fat: 1004,
  carbs: 1005,
  fiber: 1079,
  vitaminA: 1106,
  vitaminC: 1162,
  vitaminD: 1114,
  vitaminB6: 1175,
  vitaminB12: 1178,
  riboflavin: 1166,
  folate: 1177,
  iron: 1089,
  zinc: 1095,
  calcium: 1087,
} as const;

interface USDANutrient {
  nutrientId: number;
  value: number;
  unitName?: string;
}

interface USDAFood {
  fdcId: number;
  description: string;
  brandOwner?: string;
  brandName?: string;
  dataType?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  foodNutrients?: USDANutrient[];
}

interface USDAResponse {
  foods?: USDAFood[];
}

function pickNutrient(
  nutrients: USDANutrient[] | undefined,
  id: number,
): number {
  if (!nutrients) return 0;
  return nutrients.find((n) => n.nutrientId === id)?.value ?? 0;
}

// Lower number = preferred
const DATATYPE_RANK: Record<string, number> = {
  Foundation: 0,
  "SR Legacy": 1,
  Survey: 2,
  "Survey (FNDDS)": 2,
  Branded: 3,
};

function toFoodSearchResult(f: USDAFood): FoodSearchResult | null {
  const n = f.foodNutrients;
  const calories = pickNutrient(n, NUTRIENT_IDS.calories);

  // Skip nutritionally empty entries (very common in Branded data)
  if (!calories || calories <= 0) return null;

  const nutritionPer100g: NutrientTotals = {
    calories,
    protein: pickNutrient(n, NUTRIENT_IDS.protein),
    carbs: pickNutrient(n, NUTRIENT_IDS.carbs),
    fat: pickNutrient(n, NUTRIENT_IDS.fat),
    fiber: pickNutrient(n, NUTRIENT_IDS.fiber),
    water: 0,
    vitaminA: pickNutrient(n, NUTRIENT_IDS.vitaminA),
    vitaminC: pickNutrient(n, NUTRIENT_IDS.vitaminC),
    vitaminD: pickNutrient(n, NUTRIENT_IDS.vitaminD),
    vitaminB6: pickNutrient(n, NUTRIENT_IDS.vitaminB6),
    vitaminB12: pickNutrient(n, NUTRIENT_IDS.vitaminB12),
    riboflavin: pickNutrient(n, NUTRIENT_IDS.riboflavin),
    folate: pickNutrient(n, NUTRIENT_IDS.folate),
    iron: pickNutrient(n, NUTRIENT_IDS.iron),
    zinc: pickNutrient(n, NUTRIENT_IDS.zinc),
    calcium: pickNutrient(n, NUTRIENT_IDS.calcium),
  };

  const portionGrams = f.servingSize ?? 100;
  const portionLabel = f.householdServingFullText
    ? `${f.householdServingFullText} (${portionGrams}g)`
    : `${portionGrams}${f.servingSizeUnit ?? "g"}`;

  const cleanedName = cleanFoodName(f.description);
  const brand = f.brandOwner ?? f.brandName;
  const cleanedBrand = brand ? cleanFoodName(brand) : undefined;

  return {
    id: `usda-${f.fdcId}`,
    name: cleanedName,
    brand: cleanedBrand,
    source: "usda",
    usdaFdcId: String(f.fdcId),
    defaultPortionGrams: portionGrams,
    defaultPortionLabel: portionLabel,
    nutritionPer100g,
    allergenTags: [],
    ageAppropriate: { min: 6 },
  };
}

export async function searchUSDA(
  query: string,
  limit = 8,
): Promise<FoodSearchResult[]> {
  const apiKey = process.env.USDA_API_KEY?.trim() || "DEMO_KEY";
  const params = new URLSearchParams({
    query: query.trim(),
    // Fetch more than we need so we have room to dedupe + filter
    pageSize: "25",
    // Survey (FNDDS) doesn't work as a URL param; stick to the three that do
    dataType: "Foundation,SR Legacy,Branded",
    api_key: apiKey,
  });
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?${params}`;

  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 24 * 7 }, // cache 7 days
    });
    if (!res.ok) return [];
    const data = (await res.json()) as USDAResponse;
    const raw = data.foods ?? [];

    // Keep the raw dataType around for sorting before mapping strips it
    const enriched = raw
      .map((f) => {
        const result = toFoodSearchResult(f);
        if (!result) return null;
        return { result, dataType: f.dataType ?? "Branded" };
      })
      .filter((x): x is { result: FoodSearchResult; dataType: string } => !!x);

    // Sort: dataType quality first, then relevance to query
    enriched.sort((a, b) => {
      const rankDiff =
        (DATATYPE_RANK[a.dataType] ?? 9) - (DATATYPE_RANK[b.dataType] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return (
        relevanceScore(query, b.result.name) -
        relevanceScore(query, a.result.name)
      );
    });

    // Dedupe near-duplicates (California / Florida / Hass avocado → one)
    const seen = new Set<string>();
    const deduped: FoodSearchResult[] = [];
    for (const { result } of enriched) {
      const key = dedupKey(result.name, result.brand);
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(result);
      if (deduped.length >= limit) break;
    }
    return deduped;
  } catch {
    return [];
  }
}
