import { z } from 'zod';

// Parse the Open Food Facts product API v2 JSON body into our flat per-100 g nutrition shape. No network here.

/** The OFF v2 product body: just the fields this parser reads, validated before any arithmetic. */
const OffProductSchema = z.object({
  status: z.union([z.literal(1), z.number()]),
  product: z
    .object({
      product_name: z.string().optional(),
      generic_name: z.string().optional(),
      brands: z.string().optional(),
      nutriments: z.object({
        'energy-kcal_100g': z.number().optional(),
        energy_100g: z.number().optional(),
        proteins_100g: z.number().optional(),
        carbohydrates_100g: z.number().optional(),
        fat_100g: z.number().optional(),
      }),
    })
    .optional(),
});

export interface OffProduct {
  name: string;
  brand?: string;
  kcal100: number;
  proteinG100: number;
  carbsG100: number;
  fatG100: number;
}

/**
 * Parse an OFF v2 product body into `{ name, kcal100, proteinG100, carbsG100, fatG100 }`. Returns null when the
 * status isn't 1 or the energy is missing. kcal comes from `energy-kcal_100g`, else `energy_100g` kJ / 4.184.
 */
export function parseOffProduct(json: unknown): OffProduct | null {
  const parsed = OffProductSchema.safeParse(json);
  if (!parsed.success || parsed.data.status !== 1 || !parsed.data.product) return null;

  const p = parsed.data.product;
  const n = p.nutriments;
  const kcal =
    typeof n['energy-kcal_100g'] === 'number' ? n['energy-kcal_100g'] : typeof n.energy_100g === 'number' ? n.energy_100g / 4.184 : null;
  if (kcal === null || !Number.isFinite(kcal) || kcal < 0) return null;

  // OFF often sends an empty `product_name`: fall back to `generic_name` for that too.
  const name = p.product_name?.trim() || p.generic_name?.trim() || '';
  if (!name) return null;

  const brand = p.brands?.split(',')[0]?.trim();
  return {
    name,
    ...(brand ? { brand } : {}),
    kcal100: Math.round(kcal),
    proteinG100: Math.max(0, n.proteins_100g ?? 0),
    carbsG100: Math.max(0, n.carbohydrates_100g ?? 0),
    fatG100: Math.max(0, n.fat_100g ?? 0),
  };
}
