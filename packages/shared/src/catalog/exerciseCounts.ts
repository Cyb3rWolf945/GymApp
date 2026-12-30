import { expandEquipment } from '../ai/generate.ts';
import type { Equipment } from './catalog.ts';

/**
 * How many exercises of the seeded library (supabase/seed/01_exercises.sql) need each kind of equipment. The quiz runs before
 * sign-up, when the library cannot be read, so the counts are built in; `db/exercise_counts.test.ts` fails if the seed changes.
 */
export const EXERCISE_COUNTS: Record<Equipment, number> = { full_gym: 37, basic_gym: 3, dumbbells: 31, barbell: 20, kettlebell: 8, bands: 10, bodyweight: 41 };

/** The number of library exercises someone with this equipment can be given (bodyweight ones always count). */
export const exerciseCount = (equipment: readonly string[]): number => expandEquipment(equipment).reduce((n, e) => n + (EXERCISE_COUNTS[e as Equipment] ?? 0), 0);
