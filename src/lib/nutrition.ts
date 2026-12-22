export const NUTRIENTS = [
  ["calories", "kcal"], ["proteinG", "g"], ["carbsG", "g"], ["fiberG", "g"], ["sugarsG", "g"], ["addedSugarsG", "g"],
  ["fatG", "g"], ["saturatedFatG", "g"], ["transFatG", "g"], ["sodiumMg", "mg"],
] as const;
export type NutrientKey = (typeof NUTRIENTS)[number][0];

/** Converts a verified per-serving amount to per 100 g. Null in, null out: nothing is ever estimated. */
export function per100g(value: number | null, servingSizeG: number | null): number | null {
  if (value == null || !servingSizeG || servingSizeG <= 0) return null;
  return Math.round((value / servingSizeG) * 1000) / 10;
}
