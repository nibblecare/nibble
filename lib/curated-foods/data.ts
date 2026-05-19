import type { FoodSearchResult, NutrientTotals } from "../types";

/**
 * Curated everyday food database.
 *
 * Generic names ("Chicken Breast", "Apple", "Rice") that work for both
 * adults and toddlers. Nutrition per 100g from USDA reference values.
 * The portion editor lets parents log just a partial portion when needed.
 *
 * Categories below are roughly grouped: formula/dairy → fruits → vegetables →
 * grains → proteins → snacks → beverages → common combo meals.
 */

function nut(partial: Partial<NutrientTotals>): NutrientTotals {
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
    ...partial,
  };
}

const make = (
  partial: Omit<FoodSearchResult, "id" | "source"> & { id: string },
): FoodSearchResult => ({
  source: "curated",
  ...partial,
});

export const CURATED_FOODS: FoodSearchResult[] = [
  // ============================================================
  // INFANT FEEDING (formula + breast milk)
  // ============================================================
  make({
    id: "breast-milk",
    name: "Breast Milk",
    defaultPortionGrams: 30,
    defaultPortionLabel: "1 oz (30ml)",
    nutritionPer100g: nut({
      calories: 70, protein: 1.0, carbs: 7.0, fat: 4.4, water: 88,
      vitaminA: 60, vitaminC: 5, vitaminD: 0.1, vitaminB12: 0.05,
      vitaminB6: 0.011, riboflavin: 0.036, folate: 5,
      iron: 0.03, zinc: 0.17, calcium: 32,
    }),
    allergenTags: [],
    ageAppropriate: { min: 0 },
  }),
  make({
    id: "formula-prepared",
    name: "Infant Formula (prepared)",
    defaultPortionGrams: 30,
    defaultPortionLabel: "1 oz (30ml)",
    nutritionPer100g: nut({
      calories: 67, protein: 1.4, carbs: 7.4, fat: 3.5, water: 87,
      vitaminA: 60, vitaminC: 8, vitaminD: 1.0, vitaminB12: 0.2,
      vitaminB6: 0.04, riboflavin: 0.1, folate: 10,
      iron: 1.2, zinc: 0.5, calcium: 53,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 0 },
  }),

  // ============================================================
  // FRUITS
  // ============================================================
  make({
    id: "apple",
    name: "Apple",
    defaultPortionGrams: 182,
    defaultPortionLabel: "1 medium (182g)",
    nutritionPer100g: nut({
      calories: 52, protein: 0.3, carbs: 14, fat: 0.2, fiber: 2.4, water: 86,
      vitaminA: 3, vitaminC: 4.6, vitaminB6: 0.04, riboflavin: 0.03, folate: 3,
      iron: 0.12, zinc: 0.04, calcium: 6,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "applesauce",
    name: "Apple Sauce (unsweetened)",
    defaultPortionGrams: 113,
    defaultPortionLabel: "1/2 cup (113g)",
    nutritionPer100g: nut({
      calories: 42, protein: 0.2, carbs: 11, fat: 0.1, fiber: 1.2, water: 88,
      vitaminC: 1.5, vitaminB6: 0.04, riboflavin: 0.03, folate: 3,
      iron: 0.13, zinc: 0.04, calcium: 4,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "banana",
    name: "Banana",
    defaultPortionGrams: 118,
    defaultPortionLabel: "1 medium (118g)",
    nutritionPer100g: nut({
      calories: 89, protein: 1.1, carbs: 23, fat: 0.3, fiber: 2.6, water: 75,
      vitaminA: 3, vitaminC: 8.7, vitaminB6: 0.37, riboflavin: 0.07, folate: 20,
      iron: 0.3, zinc: 0.15, calcium: 5,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "orange",
    name: "Orange",
    defaultPortionGrams: 131,
    defaultPortionLabel: "1 medium (131g)",
    nutritionPer100g: nut({
      calories: 47, protein: 0.9, carbs: 12, fat: 0.1, fiber: 2.4, water: 87,
      vitaminA: 11, vitaminC: 53.2, vitaminB6: 0.06, riboflavin: 0.04, folate: 30,
      iron: 0.1, zinc: 0.07, calcium: 40,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "strawberry",
    name: "Strawberries",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1 cup sliced (100g)",
    nutritionPer100g: nut({
      calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2, water: 91,
      vitaminA: 1, vitaminC: 58.8, vitaminB6: 0.05, riboflavin: 0.02, folate: 24,
      iron: 0.41, zinc: 0.14, calcium: 16,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "blueberry",
    name: "Blueberries",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1 cup (100g)",
    nutritionPer100g: nut({
      calories: 57, protein: 0.7, carbs: 14, fat: 0.3, fiber: 2.4, water: 84,
      vitaminA: 3, vitaminC: 9.7, vitaminB6: 0.05, riboflavin: 0.04, folate: 6,
      iron: 0.28, zinc: 0.16, calcium: 6,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "raspberry",
    name: "Raspberries",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1 cup (100g)",
    nutritionPer100g: nut({
      calories: 52, protein: 1.2, carbs: 12, fat: 0.7, fiber: 6.5, water: 86,
      vitaminA: 2, vitaminC: 26.2, vitaminB6: 0.06, riboflavin: 0.04, folate: 21,
      iron: 0.69, zinc: 0.42, calcium: 25,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "mango",
    name: "Mango",
    defaultPortionGrams: 165,
    defaultPortionLabel: "1 cup pieces (165g)",
    nutritionPer100g: nut({
      calories: 60, protein: 0.8, carbs: 15, fat: 0.4, fiber: 1.6, water: 83,
      vitaminA: 54, vitaminC: 36.4, vitaminB6: 0.12, riboflavin: 0.04, folate: 43,
      iron: 0.16, zinc: 0.09, calcium: 11,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "pear",
    name: "Pear",
    defaultPortionGrams: 178,
    defaultPortionLabel: "1 medium (178g)",
    nutritionPer100g: nut({
      calories: 57, protein: 0.4, carbs: 15, fat: 0.1, fiber: 3.1, water: 84,
      vitaminA: 2, vitaminC: 4.3, vitaminB6: 0.03, riboflavin: 0.03, folate: 7,
      iron: 0.18, zinc: 0.1, calcium: 9,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "peach",
    name: "Peach",
    defaultPortionGrams: 150,
    defaultPortionLabel: "1 medium (150g)",
    nutritionPer100g: nut({
      calories: 39, protein: 0.9, carbs: 9.5, fat: 0.3, fiber: 1.5, water: 89,
      vitaminA: 16, vitaminC: 6.6, vitaminB6: 0.03, riboflavin: 0.03, folate: 4,
      iron: 0.25, zinc: 0.17, calcium: 6,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "grape",
    name: "Grapes (halved)",
    defaultPortionGrams: 92,
    defaultPortionLabel: "1 cup halved (92g)",
    nutritionPer100g: nut({
      calories: 69, protein: 0.7, carbs: 18, fat: 0.2, fiber: 0.9, water: 81,
      vitaminA: 3, vitaminC: 10.8, vitaminB6: 0.09, riboflavin: 0.07, folate: 2,
      iron: 0.36, zinc: 0.07, calcium: 10,
    }),
    allergenTags: [],
    chokingHazardForUnder: 48,
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "watermelon",
    name: "Watermelon",
    defaultPortionGrams: 152,
    defaultPortionLabel: "1 cup diced (152g)",
    nutritionPer100g: nut({
      calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2, fiber: 0.4, water: 92,
      vitaminA: 28, vitaminC: 8.1, vitaminB6: 0.05, riboflavin: 0.02, folate: 3,
      iron: 0.24, zinc: 0.1, calcium: 7,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "cantaloupe",
    name: "Cantaloupe",
    defaultPortionGrams: 160,
    defaultPortionLabel: "1 cup diced (160g)",
    nutritionPer100g: nut({
      calories: 34, protein: 0.8, carbs: 8.2, fat: 0.2, fiber: 0.9, water: 90,
      vitaminA: 169, vitaminC: 36.7, vitaminB6: 0.07, riboflavin: 0.02, folate: 21,
      iron: 0.21, zinc: 0.18, calcium: 9,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "pineapple",
    name: "Pineapple",
    defaultPortionGrams: 165,
    defaultPortionLabel: "1 cup chunks (165g)",
    nutritionPer100g: nut({
      calories: 50, protein: 0.5, carbs: 13, fat: 0.1, fiber: 1.4, water: 86,
      vitaminA: 3, vitaminC: 47.8, vitaminB6: 0.11, riboflavin: 0.03, folate: 18,
      iron: 0.29, zinc: 0.12, calcium: 13,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "kiwi",
    name: "Kiwi",
    defaultPortionGrams: 76,
    defaultPortionLabel: "1 medium (76g)",
    nutritionPer100g: nut({
      calories: 61, protein: 1.1, carbs: 15, fat: 0.5, fiber: 3, water: 83,
      vitaminA: 4, vitaminC: 92.7, vitaminB6: 0.06, riboflavin: 0.03, folate: 25,
      iron: 0.31, zinc: 0.14, calcium: 34,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "avocado",
    name: "Avocado",
    defaultPortionGrams: 150,
    defaultPortionLabel: "1 cup cubed (150g)",
    nutritionPer100g: nut({
      calories: 160, protein: 2, carbs: 9, fat: 15, fiber: 6.7, water: 73,
      vitaminA: 7, vitaminC: 10, vitaminB6: 0.26, riboflavin: 0.13, folate: 81,
      iron: 0.55, zinc: 0.64, calcium: 12,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "cherry",
    name: "Cherries (pitted)",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1 cup pitted (100g)",
    nutritionPer100g: nut({
      calories: 63, protein: 1.1, carbs: 16, fat: 0.2, fiber: 2.1, water: 82,
      vitaminA: 3, vitaminC: 7, vitaminB6: 0.05, riboflavin: 0.03, folate: 4,
      iron: 0.36, zinc: 0.07, calcium: 13,
    }),
    allergenTags: [],
    chokingHazardForUnder: 36,
    ageAppropriate: { min: 9 },
  }),

  // ============================================================
  // VEGETABLES
  // ============================================================
  make({
    id: "carrot",
    name: "Carrot (cooked)",
    defaultPortionGrams: 78,
    defaultPortionLabel: "1/2 cup sliced (78g)",
    nutritionPer100g: nut({
      calories: 35, protein: 0.8, carbs: 8.2, fat: 0.2, fiber: 3, water: 90,
      vitaminA: 852, vitaminC: 3.6, vitaminB6: 0.14, riboflavin: 0.04, folate: 14,
      iron: 0.34, zinc: 0.2, calcium: 30,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "broccoli",
    name: "Broccoli (cooked)",
    defaultPortionGrams: 78,
    defaultPortionLabel: "1/2 cup chopped (78g)",
    nutritionPer100g: nut({
      calories: 35, protein: 2.4, carbs: 7, fat: 0.4, fiber: 3.3, water: 89,
      vitaminA: 31, vitaminC: 89.2, vitaminB6: 0.17, riboflavin: 0.12, folate: 63,
      iron: 0.67, zinc: 0.45, calcium: 40,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "cauliflower",
    name: "Cauliflower (cooked)",
    defaultPortionGrams: 62,
    defaultPortionLabel: "1/2 cup (62g)",
    nutritionPer100g: nut({
      calories: 23, protein: 1.8, carbs: 4.1, fat: 0.5, fiber: 2.3, water: 93,
      vitaminA: 0, vitaminC: 44.3, vitaminB6: 0.16, riboflavin: 0.04, folate: 44,
      iron: 0.32, zinc: 0.17, calcium: 16,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "spinach",
    name: "Spinach (cooked)",
    defaultPortionGrams: 90,
    defaultPortionLabel: "1/2 cup (90g)",
    nutritionPer100g: nut({
      calories: 23, protein: 3, carbs: 3.8, fat: 0.3, fiber: 2.4, water: 91,
      vitaminA: 524, vitaminC: 9.8, vitaminB6: 0.24, riboflavin: 0.24, folate: 146,
      iron: 3.57, zinc: 0.76, calcium: 136,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "kale",
    name: "Kale (cooked)",
    defaultPortionGrams: 65,
    defaultPortionLabel: "1/2 cup chopped (65g)",
    nutritionPer100g: nut({
      calories: 28, protein: 1.9, carbs: 5.6, fat: 0.4, fiber: 2, water: 91,
      vitaminA: 681, vitaminC: 41, vitaminB6: 0.14, riboflavin: 0.07, folate: 13,
      iron: 0.9, zinc: 0.32, calcium: 72,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "sweet-potato",
    name: "Sweet Potato (cooked)",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1/2 cup mashed (100g)",
    nutritionPer100g: nut({
      calories: 86, protein: 1.6, carbs: 20, fat: 0.1, fiber: 3, water: 75,
      vitaminA: 709, vitaminC: 2.4, vitaminB6: 0.21, riboflavin: 0.06, folate: 11,
      iron: 0.61, zinc: 0.3, calcium: 30,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "potato",
    name: "Potato (baked)",
    defaultPortionGrams: 173,
    defaultPortionLabel: "1 medium (173g)",
    nutritionPer100g: nut({
      calories: 93, protein: 2.5, carbs: 21, fat: 0.1, fiber: 2.2, water: 75,
      vitaminA: 0, vitaminC: 9.6, vitaminB6: 0.31, riboflavin: 0.05, folate: 28,
      iron: 1.08, zinc: 0.36, calcium: 15,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "peas",
    name: "Green Peas (cooked)",
    defaultPortionGrams: 80,
    defaultPortionLabel: "1/2 cup (80g)",
    nutritionPer100g: nut({
      calories: 84, protein: 5.4, carbs: 16, fat: 0.2, fiber: 5.5, water: 78,
      vitaminA: 40, vitaminC: 14.2, vitaminB6: 0.22, riboflavin: 0.15, folate: 63,
      iron: 1.54, zinc: 1.19, calcium: 27,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "corn",
    name: "Corn (cooked)",
    defaultPortionGrams: 82,
    defaultPortionLabel: "1/2 cup (82g)",
    nutritionPer100g: nut({
      calories: 96, protein: 3.4, carbs: 21, fat: 1.5, fiber: 2.4, water: 73,
      vitaminA: 13, vitaminC: 5.5, vitaminB6: 0.14, riboflavin: 0.06, folate: 23,
      iron: 0.45, zinc: 0.62, calcium: 3,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "tomato",
    name: "Tomato",
    defaultPortionGrams: 123,
    defaultPortionLabel: "1 medium (123g)",
    nutritionPer100g: nut({
      calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, water: 95,
      vitaminA: 42, vitaminC: 13.7, vitaminB6: 0.08, riboflavin: 0.02, folate: 15,
      iron: 0.27, zinc: 0.17, calcium: 10,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "cucumber",
    name: "Cucumber",
    defaultPortionGrams: 104,
    defaultPortionLabel: "1 cup sliced (104g)",
    nutritionPer100g: nut({
      calories: 16, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, water: 95,
      vitaminA: 5, vitaminC: 2.8, vitaminB6: 0.04, riboflavin: 0.03, folate: 7,
      iron: 0.28, zinc: 0.2, calcium: 16,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "bell-pepper",
    name: "Bell Pepper (cooked)",
    defaultPortionGrams: 68,
    defaultPortionLabel: "1/2 cup (68g)",
    nutritionPer100g: nut({
      calories: 28, protein: 0.9, carbs: 6.7, fat: 0.2, fiber: 1.2, water: 92,
      vitaminA: 79, vitaminC: 127.7, vitaminB6: 0.23, riboflavin: 0.08, folate: 17,
      iron: 0.46, zinc: 0.13, calcium: 9,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "zucchini",
    name: "Zucchini (cooked)",
    defaultPortionGrams: 90,
    defaultPortionLabel: "1/2 cup (90g)",
    nutritionPer100g: nut({
      calories: 15, protein: 1.1, carbs: 2.7, fat: 0.4, fiber: 1, water: 95,
      vitaminA: 5, vitaminC: 12.9, vitaminB6: 0.16, riboflavin: 0.03, folate: 17,
      iron: 0.37, zinc: 0.2, calcium: 18,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "butternut-squash",
    name: "Butternut Squash (cooked)",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1/2 cup mashed (100g)",
    nutritionPer100g: nut({
      calories: 40, protein: 0.9, carbs: 10.5, fat: 0.1, fiber: 2, water: 89,
      vitaminA: 532, vitaminC: 15.1, vitaminB6: 0.15, riboflavin: 0.03, folate: 19,
      iron: 0.6, zinc: 0.13, calcium: 41,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "pumpkin",
    name: "Pumpkin (cooked)",
    defaultPortionGrams: 122,
    defaultPortionLabel: "1/2 cup mashed (122g)",
    nutritionPer100g: nut({
      calories: 20, protein: 0.7, carbs: 4.9, fat: 0.1, fiber: 1.1, water: 94,
      vitaminA: 288, vitaminC: 4.7, vitaminB6: 0.04, riboflavin: 0.08, folate: 9,
      iron: 0.57, zinc: 0.23, calcium: 15,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "green-bean",
    name: "Green Beans (cooked)",
    defaultPortionGrams: 62,
    defaultPortionLabel: "1/2 cup (62g)",
    nutritionPer100g: nut({
      calories: 35, protein: 1.9, carbs: 7.9, fat: 0.3, fiber: 3.2, water: 89,
      vitaminA: 35, vitaminC: 9.7, vitaminB6: 0.07, riboflavin: 0.1, folate: 33,
      iron: 0.65, zinc: 0.32, calcium: 44,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "asparagus",
    name: "Asparagus (cooked)",
    defaultPortionGrams: 90,
    defaultPortionLabel: "1/2 cup (90g)",
    nutritionPer100g: nut({
      calories: 22, protein: 2.4, carbs: 4.1, fat: 0.2, fiber: 2, water: 93,
      vitaminA: 50, vitaminC: 7.7, vitaminB6: 0.08, riboflavin: 0.14, folate: 149,
      iron: 0.91, zinc: 0.6, calcium: 23,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),

  // ============================================================
  // GRAINS
  // ============================================================
  make({
    id: "white-rice",
    name: "White Rice (cooked)",
    defaultPortionGrams: 158,
    defaultPortionLabel: "1 cup (158g)",
    nutritionPer100g: nut({
      calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4, water: 68,
      vitaminB6: 0.09, riboflavin: 0.05, folate: 58,
      iron: 1.2, zinc: 0.49, calcium: 10,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "brown-rice",
    name: "Brown Rice (cooked)",
    defaultPortionGrams: 195,
    defaultPortionLabel: "1 cup (195g)",
    nutritionPer100g: nut({
      calories: 112, protein: 2.6, carbs: 24, fat: 0.9, fiber: 1.8, water: 73,
      vitaminB6: 0.1, riboflavin: 0.05, folate: 4,
      iron: 0.4, zinc: 0.6, calcium: 10,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "pasta",
    name: "Pasta (cooked)",
    defaultPortionGrams: 140,
    defaultPortionLabel: "1 cup (140g)",
    nutritionPer100g: nut({
      calories: 158, protein: 5.8, carbs: 31, fat: 0.9, fiber: 1.8, water: 62,
      vitaminB6: 0.05, riboflavin: 0.14, folate: 18,
      iron: 1.28, zinc: 0.5, calcium: 7,
    }),
    allergenTags: ["wheat"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "white-bread",
    name: "White Bread",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 slice (28g)",
    nutritionPer100g: nut({
      calories: 265, protein: 9, carbs: 49, fat: 3.2, fiber: 2.7, water: 36,
      vitaminB6: 0.05, riboflavin: 0.16, folate: 85,
      iron: 3.6, zinc: 0.74, calcium: 144,
    }),
    allergenTags: ["wheat"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "whole-wheat-bread",
    name: "Whole Wheat Bread",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 slice (28g)",
    nutritionPer100g: nut({
      calories: 247, protein: 13, carbs: 41, fat: 4.2, fiber: 7, water: 36,
      vitaminB6: 0.2, riboflavin: 0.18, folate: 44,
      iron: 2.5, zinc: 1.8, calcium: 107,
    }),
    allergenTags: ["wheat"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "oatmeal",
    name: "Oatmeal (cooked)",
    defaultPortionGrams: 234,
    defaultPortionLabel: "1 cup (234g)",
    nutritionPer100g: nut({
      calories: 71, protein: 2.5, carbs: 12, fat: 1.5, fiber: 1.7, water: 84,
      vitaminB6: 0.005, riboflavin: 0.02, folate: 6,
      iron: 0.9, zinc: 0.61, calcium: 9,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "baby-oatmeal-cereal",
    name: "Baby Oatmeal Cereal (iron-fortified)",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 serving dry (~28g)",
    nutritionPer100g: nut({
      calories: 380, protein: 11, carbs: 70, fat: 6, fiber: 9, water: 9,
      vitaminA: 250, vitaminC: 24, vitaminD: 6, vitaminB12: 1.2,
      vitaminB6: 0.5, riboflavin: 0.5, folate: 100,
      iron: 41, zinc: 4.5, calcium: 250,
    }),
    allergenTags: [],
    ageAppropriate: { min: 4 },
  }),
  make({
    id: "quinoa",
    name: "Quinoa (cooked)",
    defaultPortionGrams: 185,
    defaultPortionLabel: "1 cup (185g)",
    nutritionPer100g: nut({
      calories: 120, protein: 4.4, carbs: 21, fat: 1.9, fiber: 2.8, water: 72,
      vitaminB6: 0.12, riboflavin: 0.11, folate: 42,
      iron: 1.49, zinc: 1.09, calcium: 17,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "cheerios",
    name: "Cheerios",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 cup (28g)",
    nutritionPer100g: nut({
      calories: 379, protein: 12, carbs: 73, fat: 7, fiber: 11, water: 4,
      vitaminA: 357, vitaminC: 21, vitaminD: 7, vitaminB12: 1.8,
      vitaminB6: 0.5, riboflavin: 0.43, folate: 750,
      iron: 32, zinc: 5, calcium: 357,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),

  // ============================================================
  // PROTEINS
  // ============================================================
  make({
    id: "chicken-breast",
    name: "Chicken Breast (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 165, protein: 31, fat: 3.6, water: 65, vitaminB12: 0.34,
      vitaminB6: 0.6, riboflavin: 0.12, folate: 4,
      iron: 1, zinc: 1, calcium: 15,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "chicken-thigh",
    name: "Chicken Thigh (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 209, protein: 26, fat: 11, water: 60, vitaminB12: 0.36,
      vitaminB6: 0.36, riboflavin: 0.22, folate: 7,
      iron: 1.1, zinc: 2, calcium: 12,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "ground-beef",
    name: "Ground Beef (85% lean, cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 215, protein: 26, fat: 12, water: 60, vitaminB12: 2.5,
      vitaminB6: 0.39, riboflavin: 0.18, folate: 8,
      iron: 2.4, zinc: 5.8, calcium: 18,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "beef-steak",
    name: "Beef Steak (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 271, protein: 25, fat: 18, water: 56, vitaminB12: 2.6,
      vitaminB6: 0.36, riboflavin: 0.16, folate: 7,
      iron: 2.6, zinc: 4.5, calcium: 12,
    }),
    allergenTags: [],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "pork-loin",
    name: "Pork Loin (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 187, protein: 25, fat: 9, water: 62, vitaminB12: 0.6,
      vitaminB6: 0.49, riboflavin: 0.34, folate: 5,
      iron: 0.84, zinc: 2.34, calcium: 19,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "turkey-breast",
    name: "Turkey Breast (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 135, protein: 30, fat: 1, water: 67, vitaminB12: 0.4,
      vitaminB6: 0.81, riboflavin: 0.21, folate: 6,
      iron: 1.4, zinc: 1.7, calcium: 13,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "salmon",
    name: "Salmon (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 208, protein: 22, fat: 13, water: 64,
      vitaminA: 12, vitaminD: 11, vitaminB12: 3.2,
      vitaminB6: 0.6, riboflavin: 0.4, folate: 25,
      iron: 0.34, zinc: 0.36, calcium: 9,
    }),
    allergenTags: ["fish"],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "tuna",
    name: "Tuna (canned in water)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 116, protein: 26, fat: 0.8, water: 71, vitaminB12: 2.5,
      vitaminB6: 0.32, riboflavin: 0.08, folate: 4,
      iron: 1.4, zinc: 0.48, calcium: 14,
    }),
    allergenTags: ["fish"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "shrimp",
    name: "Shrimp (cooked)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "3 oz (85g)",
    nutritionPer100g: nut({
      calories: 99, protein: 24, fat: 0.3, water: 75, vitaminB12: 1.4,
      vitaminB6: 0.13, riboflavin: 0.04, folate: 19,
      iron: 0.5, zinc: 1.34, calcium: 70,
    }),
    allergenTags: ["shellfish"],
    ageAppropriate: { min: 9 },
  }),
  make({
    id: "egg",
    name: "Egg (scrambled)",
    defaultPortionGrams: 50,
    defaultPortionLabel: "1 large (50g)",
    nutritionPer100g: nut({
      calories: 148, protein: 10, carbs: 1.6, fat: 11, water: 75,
      vitaminA: 84, vitaminD: 1.1, vitaminB12: 0.7,
      vitaminB6: 0.14, riboflavin: 0.46, folate: 47,
      iron: 1.3, zinc: 0.93, calcium: 50,
    }),
    allergenTags: ["egg"],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "tofu",
    name: "Tofu (firm)",
    defaultPortionGrams: 85,
    defaultPortionLabel: "1/2 cup (85g)",
    nutritionPer100g: nut({
      calories: 76, protein: 8, carbs: 1.9, fat: 4.8, fiber: 0.3, water: 85,
      vitaminA: 5, vitaminB6: 0.05, riboflavin: 0.06, folate: 15,
      iron: 5.4, zinc: 0.8, calcium: 350,
    }),
    allergenTags: ["soy"],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "lentils",
    name: "Lentils (cooked)",
    defaultPortionGrams: 198,
    defaultPortionLabel: "1 cup (198g)",
    nutritionPer100g: nut({
      calories: 116, protein: 9, carbs: 20, fat: 0.4, fiber: 7.9, water: 70,
      vitaminC: 1.5, vitaminB6: 0.18, riboflavin: 0.07, folate: 181,
      iron: 3.33, zinc: 1.27, calcium: 19,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "black-beans",
    name: "Black Beans (cooked)",
    defaultPortionGrams: 172,
    defaultPortionLabel: "1 cup (172g)",
    nutritionPer100g: nut({
      calories: 132, protein: 8.9, carbs: 23.7, fat: 0.5, fiber: 8.7, water: 66,
      vitaminB6: 0.07, riboflavin: 0.06, folate: 149,
      iron: 2.1, zinc: 1.12, calcium: 27,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "chickpeas",
    name: "Chickpeas (cooked)",
    defaultPortionGrams: 164,
    defaultPortionLabel: "1 cup (164g)",
    nutritionPer100g: nut({
      calories: 164, protein: 8.9, carbs: 27, fat: 2.6, fiber: 7.6, water: 60,
      vitaminB6: 0.14, riboflavin: 0.06, folate: 172,
      iron: 2.89, zinc: 1.53, calcium: 49,
    }),
    allergenTags: [],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "peanut-butter",
    name: "Peanut Butter (smooth)",
    defaultPortionGrams: 32,
    defaultPortionLabel: "2 tbsp (32g)",
    nutritionPer100g: nut({
      calories: 588, protein: 25, carbs: 20, fat: 50, fiber: 6, water: 1,
      vitaminB6: 0.55, riboflavin: 0.11, folate: 92,
      iron: 1.9, zinc: 2.78, calcium: 49,
    }),
    allergenTags: ["peanut"],
    ageAppropriate: { min: 6 },
  }),

  // ============================================================
  // DAIRY
  // ============================================================
  make({
    id: "whole-milk",
    name: "Whole Milk",
    defaultPortionGrams: 244,
    defaultPortionLabel: "1 cup (244g)",
    nutritionPer100g: nut({
      calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, water: 88,
      vitaminA: 46, vitaminD: 1.2, vitaminB12: 0.45,
      vitaminB6: 0.04, riboflavin: 0.17, folate: 5,
      iron: 0.03, zinc: 0.37, calcium: 113,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "skim-milk",
    name: "Skim Milk",
    defaultPortionGrams: 245,
    defaultPortionLabel: "1 cup (245g)",
    nutritionPer100g: nut({
      calories: 34, protein: 3.4, carbs: 5, fat: 0.1, water: 91,
      vitaminA: 60, vitaminD: 1.2, vitaminB12: 0.5,
      vitaminB6: 0.04, riboflavin: 0.18, folate: 5,
      iron: 0.04, zinc: 0.4, calcium: 122,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 24 },
  }),
  make({
    id: "yogurt-plain",
    name: "Yogurt (plain, whole milk)",
    defaultPortionGrams: 170,
    defaultPortionLabel: "3/4 cup (170g)",
    nutritionPer100g: nut({
      calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, water: 88,
      vitaminA: 27, vitaminD: 0.1, vitaminB12: 0.4,
      vitaminB6: 0.05, riboflavin: 0.14, folate: 7,
      iron: 0.05, zinc: 0.59, calcium: 121,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "greek-yogurt",
    name: "Greek Yogurt (plain)",
    defaultPortionGrams: 170,
    defaultPortionLabel: "3/4 cup (170g)",
    nutritionPer100g: nut({
      calories: 59, protein: 10, carbs: 3.6, fat: 0.4, water: 85,
      vitaminA: 1, vitaminB12: 0.75,
      vitaminB6: 0.06, riboflavin: 0.28, folate: 7,
      iron: 0.07, zinc: 0.52, calcium: 110,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "cheddar-cheese",
    name: "Cheddar Cheese",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 oz (28g)",
    nutritionPer100g: nut({
      calories: 403, protein: 25, carbs: 1.3, fat: 33, water: 37,
      vitaminA: 263, vitaminD: 0.6, vitaminB12: 1.1,
      vitaminB6: 0.07, riboflavin: 0.38, folate: 18,
      iron: 0.68, zinc: 3.11, calcium: 721,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "mozzarella",
    name: "Mozzarella Cheese",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 oz (28g)",
    nutritionPer100g: nut({
      calories: 280, protein: 28, carbs: 3.1, fat: 17, water: 50,
      vitaminA: 179, vitaminB12: 2.3,
      vitaminB6: 0.04, riboflavin: 0.34, folate: 9,
      iron: 0.44, zinc: 2.92, calcium: 731,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "cottage-cheese",
    name: "Cottage Cheese",
    defaultPortionGrams: 113,
    defaultPortionLabel: "1/2 cup (113g)",
    nutritionPer100g: nut({
      calories: 98, protein: 11, carbs: 3.4, fat: 4.3, water: 80,
      vitaminA: 38, vitaminB12: 0.4,
      vitaminB6: 0.07, riboflavin: 0.16, folate: 12,
      iron: 0.07, zinc: 0.4, calcium: 83,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "butter",
    name: "Butter",
    defaultPortionGrams: 14,
    defaultPortionLabel: "1 tbsp (14g)",
    nutritionPer100g: nut({
      calories: 717, protein: 0.9, carbs: 0.1, fat: 81, water: 16,
      vitaminA: 684, vitaminD: 1.5, vitaminB12: 0.17,
      iron: 0.02, zinc: 0.09, calcium: 24,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),

  // ============================================================
  // COMBO MEALS / KID FOODS
  // ============================================================
  make({
    id: "mac-and-cheese",
    name: "Macaroni and Cheese",
    defaultPortionGrams: 200,
    defaultPortionLabel: "1 cup (200g)",
    nutritionPer100g: nut({
      calories: 164, protein: 6.4, carbs: 20, fat: 6.6, fiber: 1, water: 64,
      vitaminA: 50, vitaminB12: 0.2,
      vitaminB6: 0.05, riboflavin: 0.18, folate: 28,
      iron: 0.99, zinc: 0.79, calcium: 113,
    }),
    allergenTags: ["milk", "wheat"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "pizza-cheese",
    name: "Cheese Pizza (1 slice)",
    defaultPortionGrams: 107,
    defaultPortionLabel: "1 slice (107g)",
    nutritionPer100g: nut({
      calories: 266, protein: 11, carbs: 33, fat: 10, fiber: 2.3, water: 43,
      vitaminA: 50, vitaminB12: 0.5,
      vitaminB6: 0.05, riboflavin: 0.25, folate: 75,
      iron: 2.5, zinc: 1.5, calcium: 188,
    }),
    allergenTags: ["milk", "wheat"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "chicken-nuggets",
    name: "Chicken Nuggets",
    defaultPortionGrams: 100,
    defaultPortionLabel: "5 pieces (100g)",
    nutritionPer100g: nut({
      calories: 296, protein: 15, carbs: 19, fat: 19, fiber: 1, water: 47,
      vitaminB12: 0.2, vitaminB6: 0.15, riboflavin: 0.14, folate: 31,
      iron: 1.4, zinc: 0.9, calcium: 18,
    }),
    allergenTags: ["wheat", "egg"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "hummus",
    name: "Hummus",
    defaultPortionGrams: 30,
    defaultPortionLabel: "2 tbsp (30g)",
    nutritionPer100g: nut({
      calories: 166, protein: 7.9, carbs: 14, fat: 9.6, fiber: 6, water: 65,
      vitaminC: 8, vitaminB6: 0.4, riboflavin: 0.06, folate: 83,
      iron: 2.44, zinc: 1.62, calcium: 38,
    }),
    allergenTags: ["sesame"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "scrambled-eggs-and-toast",
    name: "Eggs & Toast",
    defaultPortionGrams: 100,
    defaultPortionLabel: "1 egg + 1 slice (~100g)",
    nutritionPer100g: nut({
      calories: 200, protein: 11, carbs: 18, fat: 9, fiber: 2, water: 55,
      vitaminA: 50, vitaminB12: 0.4,
      vitaminB6: 0.1, riboflavin: 0.3, folate: 50,
      iron: 2.2, zinc: 1.3, calcium: 90,
    }),
    allergenTags: ["egg", "wheat"],
    ageAppropriate: { min: 9 },
  }),

  // ============================================================
  // SNACKS
  // ============================================================
  make({
    id: "crackers",
    name: "Crackers (saltines)",
    defaultPortionGrams: 14,
    defaultPortionLabel: "5 crackers (14g)",
    nutritionPer100g: nut({
      calories: 421, protein: 9, carbs: 74, fat: 9, fiber: 2.8, water: 4,
      vitaminB6: 0.04, riboflavin: 0.3, folate: 96,
      iron: 4.65, zinc: 0.71, calcium: 137,
    }),
    allergenTags: ["wheat"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "baby-puffs",
    name: "Baby Puffs",
    defaultPortionGrams: 7,
    defaultPortionLabel: "1 serving (7g)",
    nutritionPer100g: nut({
      calories: 400, protein: 7, carbs: 86, fat: 4, fiber: 7, water: 3,
      vitaminA: 200, vitaminC: 30,
      vitaminB6: 0.5, riboflavin: 0.5, folate: 100,
      iron: 21, zinc: 4, calcium: 50,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "yogurt-melts",
    name: "Yogurt Melts",
    defaultPortionGrams: 7,
    defaultPortionLabel: "1 serving (7g)",
    nutritionPer100g: nut({
      calories: 386, protein: 14, carbs: 71, fat: 4.3, water: 3,
      vitaminB12: 0.4, vitaminB6: 0.05, riboflavin: 0.4, folate: 14,
      calcium: 286,
    }),
    allergenTags: ["milk"],
    ageAppropriate: { min: 8 },
  }),
  make({
    id: "granola-bar",
    name: "Granola Bar",
    defaultPortionGrams: 28,
    defaultPortionLabel: "1 bar (28g)",
    nutritionPer100g: nut({
      calories: 471, protein: 10, carbs: 64, fat: 20, fiber: 4.4, water: 6,
      vitaminB6: 0.1, riboflavin: 0.13, folate: 30,
      iron: 2.4, zinc: 1.7, calcium: 78,
    }),
    allergenTags: ["wheat"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "goldfish",
    name: "Goldfish Crackers",
    defaultPortionGrams: 30,
    defaultPortionLabel: "55 pieces (30g)",
    nutritionPer100g: nut({
      calories: 467, protein: 10, carbs: 63, fat: 17, fiber: 3.3, water: 3,
      vitaminB6: 0.1, riboflavin: 0.2, folate: 67,
      iron: 3.3, zinc: 1, calcium: 67,
    }),
    allergenTags: ["wheat", "milk"],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "rice-cake",
    name: "Rice Cake",
    defaultPortionGrams: 9,
    defaultPortionLabel: "1 cake (9g)",
    nutritionPer100g: nut({
      calories: 387, protein: 8, carbs: 82, fat: 2.8, fiber: 4.2, water: 6,
      vitaminB6: 0.18, riboflavin: 0.03, folate: 5,
      iron: 1.46, zinc: 1.65, calcium: 11,
    }),
    allergenTags: [],
    ageAppropriate: { min: 9 },
  }),

  // ============================================================
  // BEVERAGES
  // ============================================================
  make({
    id: "water",
    name: "Water",
    defaultPortionGrams: 240,
    defaultPortionLabel: "1 cup (240ml)",
    nutritionPer100g: nut({
      calories: 0, water: 100,
    }),
    allergenTags: [],
    ageAppropriate: { min: 6 },
  }),
  make({
    id: "apple-juice",
    name: "Apple Juice",
    defaultPortionGrams: 120,
    defaultPortionLabel: "1/2 cup (120ml)",
    nutritionPer100g: nut({
      calories: 46, protein: 0.1, carbs: 11.3, fat: 0.1, water: 88,
      vitaminC: 0.9, vitaminB6: 0.02, folate: 0,
      iron: 0.12, zinc: 0.02, calcium: 8,
    }),
    allergenTags: [],
    ageAppropriate: { min: 12 },
  }),
  make({
    id: "orange-juice",
    name: "Orange Juice",
    defaultPortionGrams: 120,
    defaultPortionLabel: "1/2 cup (120ml)",
    nutritionPer100g: nut({
      calories: 45, protein: 0.7, carbs: 10.4, fat: 0.2, water: 88,
      vitaminA: 8, vitaminC: 50, vitaminB6: 0.04, folate: 30,
      iron: 0.2, zinc: 0.05, calcium: 11,
    }),
    allergenTags: [],
    ageAppropriate: { min: 12 },
  }),
];

export function searchCuratedFoods(
  query: string,
  limit = 12,
): FoodSearchResult[] {
  const q = query.toLowerCase().trim();
  if (!q) return CURATED_FOODS.slice(0, limit);
  return CURATED_FOODS.filter((f) => {
    const haystack = `${f.name} ${f.brand ?? ""}`.toLowerCase();
    return haystack.includes(q);
  }).slice(0, limit);
}

export function getCuratedFoodById(id: string): FoodSearchResult | undefined {
  return CURATED_FOODS.find((f) => f.id === id);
}
