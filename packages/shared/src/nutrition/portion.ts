// Portion math: scale a per-100 g macro profile to an arbitrary gram weight.

export interface MacroProfile {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/**
 * The macros for `grams` of a food whose per-100 g profile is `per100`. Kcal round to integers, grams to one
 * decimal. A non-positive or non-finite portion returns all zeros.
 */
export function macrosForPortion(per100: MacroProfile, grams: number): MacroProfile {
  if (!Number.isFinite(grams) || grams <= 0) return { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  const f = grams / 100;
  const round1 = (n: number): number => Math.round(n * 10) / 10;
  return {
    kcal: Math.round(per100.kcal * f),
    proteinG: round1(per100.proteinG * f),
    carbsG: round1(per100.carbsG * f),
    fatG: round1(per100.fatG * f),
  };
}
