import type { Equipment } from '@gymapp/shared';

// "Where you train" is stored in the existing `location` and `equipment` answers. Pure rules, so they are unit-tested.

export const PLACES = ['full', 'basic', 'home', 'none'] as const;
export type Place = (typeof PLACES)[number];

/** The equipment someone can own at home. */
export const HOME_ITEMS = ['dumbbells', 'barbell', 'bands', 'kettlebell'] as const satisfies readonly Equipment[];

export function placeOf(location: string | undefined, equipment: readonly string[] | undefined): Place | null {
  const e = equipment ?? [];
  if (e.includes('full_gym')) return 'full';
  if (e.includes('basic_gym')) return 'basic';
  if (!location) return null;
  return e.length === 1 && e[0] === 'bodyweight' ? 'none' : 'home';
}

/** The answers for a picked place. "At home" keeps what was already ticked there, and needs at least one item. */
export function placeAnswers(place: Place, equipment: readonly Equipment[] | undefined): { location: 'gym' | 'home'; equipment: Equipment[] } {
  if (place === 'full') return { location: 'gym', equipment: ['full_gym'] };
  if (place === 'basic') return { location: 'gym', equipment: ['basic_gym'] };
  if (place === 'none') return { location: 'home', equipment: ['bodyweight'] };
  return { location: 'home', equipment: (equipment ?? []).filter((e) => (HOME_ITEMS as readonly string[]).includes(e)) };
}
