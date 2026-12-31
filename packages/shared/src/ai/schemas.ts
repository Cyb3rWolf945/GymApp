import { z } from 'zod';

// LLM output contracts. Converted to JSON Schema for response_format, then validated
// again deterministically (slugs exist in the candidate lists, etc.) by the caller.

const slug = z.string().min(1).max(80);

export const WORKOUT_SPLITS = ['full_body', 'upper_lower', 'push_pull_legs', 'body_part'] as const;

export const WorkoutExerciseSchema = z.object({
  exerciseSlug: slug,
  sets: z.number().int().min(1).max(8),
  repsMin: z.number().int().min(1).max(50),
  repsMax: z.number().int().min(1).max(50),
  rpe: z.number().min(5).max(10),
  restSeconds: z.number().int().min(15).max(600),
});

export const WorkoutPlanSchema = z.object({
  split: z.enum(WORKOUT_SPLITS),
  days: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        exercises: z.array(WorkoutExerciseSchema).min(1).max(12),
      }),
    )
    .min(1)
    .max(7),
  rationale: z.string().min(1).max(1200),
});
export type WorkoutPlan = z.infer<typeof WorkoutPlanSchema>;

export const NutritionMealSchema = z.object({
  name: z.string().min(1).max(40),
  recipeSlug: slug,
  /** Multiplier of the recipe's stated serving. */
  portions: z.number().min(0.25).max(4),
});

export const NutritionPlanSchema = z.object({
  days: z
    .array(
      z.object({
        dayType: z.enum(['training', 'rest']),
        meals: z.array(NutritionMealSchema).min(2).max(6),
        kcal: z.number().min(800).max(6000),
        proteinG: z.number().min(0).max(500),
        carbsG: z.number().min(0).max(1000),
        fatG: z.number().min(0).max(400),
      }),
    )
    .min(1)
    .max(7),
  rationale: z.string().min(1).max(1200),
});
export type NutritionPlan = z.infer<typeof NutritionPlanSchema>;

export const PLAN_KINDS = ['workout_plan', 'nutrition_plan'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

export const PLAN_SCHEMAS = {
  workout_plan: { name: 'workout_plan', schema: WorkoutPlanSchema },
  nutrition_plan: { name: 'nutrition_plan', schema: NutritionPlanSchema },
} as const;

/** The plan schema caps the rationale; older generated jobs can exceed it (for example after many dislikes). */
export const MAX_RATIONALE_CHARS = 1200;

const clampNumber = (value: unknown, min: number, max: number): unknown =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : value;

/**
 * Read a nutrition plan as the app needs it. A plan that was stored before a limit changed (or a template with a long
 * rationale) is repaired on the safe edges: the rationale is shortened and numeric totals are capped. Structural
 * problems (missing days, meals or recipe slugs) are left to the strict schema and return null, so the app can show
 * a clear error instead of a blank screen.
 */
export function repairNutritionPlan(raw: unknown): NutritionPlan | null {
  const strict = NutritionPlanSchema.safeParse(raw);
  if (strict.success) return strict.data;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const plan = raw as Record<string, unknown>;
  if (!Array.isArray(plan.days)) return null;
  const days = plan.days.map((day) => {
    if (!day || typeof day !== 'object' || Array.isArray(day)) return day;
    const d = day as Record<string, unknown>;
    return {
      ...d,
      kcal: clampNumber(d.kcal, 800, 6000),
      proteinG: clampNumber(d.proteinG, 0, 500),
      carbsG: clampNumber(d.carbsG, 0, 1000),
      fatG: clampNumber(d.fatG, 0, 400),
    };
  });
  const rationale = typeof plan.rationale === 'string' && plan.rationale.trim()
    ? plan.rationale.trim().slice(0, MAX_RATIONALE_CHARS)
    : 'Your meal plan is ready.';
  const parsed = NutritionPlanSchema.safeParse({ ...plan, days, rationale });
  return parsed.success ? parsed.data : null;
}

/** JSON Schema for OpenRouter `response_format.json_schema.schema` (strict mode). */
export function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(schema) as Record<string, unknown>;
  delete out.$schema;
  return out;
}
