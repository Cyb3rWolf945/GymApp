import type { MealKind } from '../plan/nutritionArt.ts';
import { type ConfirmItem, setGrams } from './photoConfirm.ts';

// Flat top-down plate drawings (ported from docs/design/playful/prototype/FoodPlate.html), which dish a meal gets, and the
// portion sizes of a scanned plate. The drawing is data (paths on a 200 × 200 box); the app renders it with SVG.

export type Dish = 'bowl' | 'oats' | 'salmon' | 'snack';

const DISH_WORDS: [Dish, RegExp][] = [
  ['oats', /\b(oat|oats|porridge|yogurt|yoghurt|granola|muesli|pancake|pancakes|cereal)\b/],
  ['salmon', /\b(salmon|fish|tuna|cod|trout|sardines?|shrimp|prawns?)\b/],
  ['snack', /\b(banana|peanut|nuts?|almonds?|apple|bar|shake|smoothie|crackers?)\b/],
  ['bowl', /\b(bowl|rice|chicken|turkey|beef|pasta|salad|quinoa|tofu|lentils?|chili|curry|wrap)\b/],
];

const DISH_OF_MEAL: Record<MealKind, Dish> = { breakfast: 'oats', lunch: 'bowl', dinner: 'salmon', snack: 'snack', other: 'bowl' };

/** The plate for a dish: by what its name says, else by the meal it is. */
export function dishOf(name: string, kind: MealKind = 'other'): Dish {
  const text = name.toLowerCase();
  return DISH_WORDS.find(([, re]) => re.test(text))?.[0] ?? DISH_OF_MEAL[kind];
}

export interface PlateShape {
  d: string;
  fill: string;
  stroke?: string;
  width?: number;
  rotate?: readonly [number, number, number];
  opacity?: number;
}

const r = (v: number) => Math.round(v * 10) / 10;
const ellipse = (cx: number, cy: number, rx: number, ry: number) => `M${r(cx - rx)} ${r(cy)} a${r(rx)} ${r(ry)} 0 1 0 ${r(2 * rx)} 0 a${r(rx)} ${r(ry)} 0 1 0 ${r(-2 * rx)} 0`;

type Extra = Omit<PlateShape, 'd' | 'fill'>;

/** The shapes of a plate, back to front. The same dish always draws the same. */
export function plateShapes(dish: Dish): PlateShape[] {
  const out: PlateShape[] = [];
  const add = (d: string, fill = 'none', extra: Extra = {}) => out.push({ d, fill, ...extra });
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const scatter = (count: number, min: number, spread: number, rx: number, ry: number, fill: string) => {
    for (let i = 0; i < count; i++) {
      const a = rnd() * 6.28;
      const d = min + rnd() * spread;
      const x = 100 + Math.cos(a) * d;
      const y = 100 + Math.sin(a) * d;
      add(ellipse(x, y, rx, ry), fill, { rotate: [r(rnd() * 180), r(x), r(y)] });
    }
  };

  add(ellipse(104, 108, 90, 90), '#1D1A33', { opacity: 0.14 });
  if (dish === 'bowl' || dish === 'oats') {
    add(ellipse(100, 100, 90, 90), '#FFFFFF');
    add(ellipse(100, 100, 90, 90), 'none', { stroke: '#ECE8F8', width: 3 });
    add(ellipse(100, 100, 74, 74), dish === 'bowl' ? '#FFF8EA' : '#FFFDF7');
    add(ellipse(100, 100, 74, 74), 'none', { stroke: '#1D1A33', width: 6, opacity: 0.05 });
  } else {
    add(ellipse(100, 100, 92, 92), '#FFFFFF');
    add(ellipse(100, 100, 80, 80), 'none', { stroke: '#ECE8F8', width: 3 });
  }

  if (dish === 'bowl') {
    scatter(46, 10, 58, 3.2, 1.6, '#EFE3C8');
    for (const [x, y, a] of [[118, 66, -20], [130, 82, -8], [136, 100, 6], [132, 118, 20], [120, 132, 34]] as const) {
      add(`M${x - 18} ${y - 8} h36 a8 8 0 0 1 0 16 h-36 a8 8 0 0 1 0 -16z`, '#E9A65A', { rotate: [a, x, y] });
      add(`M${x - 10} ${y - 6} l-4 12 M${x} ${y - 6} l-4 12 M${x + 10} ${y - 6} l-4 12`, 'none', { stroke: '#A9601F', width: 2.6, rotate: [a, x, y] });
    }
    add('M110 70 q8 10 0 20 q-8 10 2 22 q8 10 -2 22', 'none', { stroke: '#7A3B12', width: 3, opacity: 0.85 });
    for (const [x, y] of [[62, 76], [56, 102], [72, 122]] as const) {
      add(`M${x} ${y + 6} l6 12`, 'none', { stroke: '#7DBE5A', width: 6 });
      for (const [dx, dy, rr] of [[0, 0, 9], [-8, 4, 7], [8, 4, 7], [-4, -6, 7], [5, -6, 7]] as const) add(ellipse(x + dx, y + dy, rr, rr), '#2E9E57');
      for (const [dx, dy] of [[-2, -2], [4, 2], [-6, 4]] as const) add(ellipse(x + dx, y + dy, 2.4, 2.4), '#4CC274');
    }
    add('M84 140 a14 14 0 0 1 28 0 z', '#B9DB6A');
    add('M84 140 a14 14 0 0 1 28 0', 'none', { stroke: '#6E9A2E', width: 3 });
    add(ellipse(98, 136, 4, 4), '#8A5A2B', { opacity: 0.9 });
    for (let i = 0; i < 14; i++) {
      const x = 70 + rnd() * 70;
      const y = 60 + rnd() * 80;
      add(ellipse(x, y, 1.4, 0.8), i % 3 ? '#FFFFFF' : '#1D1A33', { rotate: [r(rnd() * 180), r(x), r(y)] });
    }
    add('M150 140 l18 -6 a12 12 0 0 1 -12 18 z', '#C6F432');
    add('M150 140 l18 -6 a12 12 0 0 1 -12 18 z', 'none', { stroke: '#8FBF12', width: 2.4 });
  }
  if (dish === 'oats') {
    scatter(22, 20, 48, 5, 3, '#E7CC97');
    for (const [x, y] of [[78, 84], [88, 72], [70, 100], [92, 92], [82, 112]] as const) {
      add(ellipse(x, y, 7, 7), '#4B5BD6');
      add(ellipse(x - 2, y - 2, 2, 2), '#8F9BFF');
    }
    for (const [x, y] of [[120, 80], [132, 96], [116, 102]] as const) {
      add(ellipse(x, y, 8, 9), '#E2485F');
      for (const [dx, dy] of [[-3, -3], [3, -2], [0, 3], [-3, 4], [4, 4]] as const) add(ellipse(x + dx, y + dy, 1.2, 1.2), '#FF9AAB');
    }
    for (const [x, y] of [[110, 128], [126, 128], [96, 132]] as const) {
      add(ellipse(x, y, 9, 9), '#FFE89E');
      add(ellipse(x, y, 9, 9), 'none', { stroke: '#E8C45A', width: 1.6 });
      add(ellipse(x, y, 2, 2), '#C99A2E', { opacity: 0.6 });
    }
    add('M60 64 q20 -8 30 6 q10 14 30 4 q16 -8 24 4', 'none', { stroke: '#F2B33D', width: 4, opacity: 0.9 });
  }
  if (dish === 'salmon') {
    add('M58 70 q40 -26 84 0 q14 12 4 28 q-44 22 -88 0 q-12 -16 0 -28z', '#FF8F6B');
    for (const i of [0, 1, 2, 3]) add(`M${72 + i * 18} 62 q-6 18 2 36`, 'none', { stroke: '#FFD3C2', width: 3 });
    add('M58 70 q40 -26 84 0', 'none', { stroke: '#C25A3B', width: 3, opacity: 0.5 });
    for (const [x, y] of [[64, 128], [84, 140], [76, 116], [100, 134], [60, 146]] as const) {
      add(ellipse(x, y, 11, 9), '#F2C055');
      add(ellipse(x + 3, y - 2, 3, 2), '#D9952B');
      add(ellipse(x - 4, y + 3, 2, 1.5), '#D9952B');
    }
    for (const i of [0, 1, 2, 3, 4]) add(`M${118 + i * 6} ${112 + i * 2} l20 30`, 'none', { stroke: i % 2 ? '#3FA34D' : '#4CAF50', width: 5.5 });
    add(ellipse(150, 92, 13, 13), '#FFF27A');
    add(ellipse(150, 92, 13, 13), 'none', { stroke: '#E8C93A', width: 2.6 });
    for (const a of [0, 60, 120]) add('M150 80 v24', 'none', { stroke: '#E8C93A', width: 1.4, rotate: [a, 150, 92] });
  }
  if (dish === 'snack') {
    for (const [x, y] of [[72, 96], [92, 86], [112, 92], [130, 104], [80, 118], [102, 112]] as const) {
      add(ellipse(x, y, 12, 12), '#FFE89E');
      add(ellipse(x, y, 12, 12), 'none', { stroke: '#E8C45A', width: 2 });
      add(ellipse(x, y, 3, 3), '#C99A2E', { opacity: 0.5 });
    }
    add(ellipse(118, 136, 22, 16), '#C07A36');
    add('M104 136 q14 -14 28 0 q-10 -6 -18 2', 'none', { stroke: '#E09A52', width: 4 });
    for (const [x, y] of [[70, 142], [84, 150], [146, 80]] as const) add(ellipse(x, y, 6, 4), '#D9A066', { rotate: [30, x, y] });
  }
  return out;
}

export const PORTION_SIZES = { small: 0.7, regular: 1, large: 1.4 } as const;
export type PortionSize = keyof typeof PORTION_SIZES;

/** Every food's grams when the plate goes from one portion size to another. */
export function resizePlate(items: readonly ConfirmItem[], from: PortionSize, to: PortionSize): ConfirmItem[] {
  const factor = PORTION_SIZES[to] / PORTION_SIZES[from];
  return items.reduce<ConfirmItem[]>((list, i) => setGrams(list, i.key, Math.round(i.grams * factor)), [...items]);
}
