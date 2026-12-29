import type { MascotKind } from '@gymapp/shared';

/** The mascot's face and arms for a mood, ported from docs/design/playful/prototype/Mascot.html. Pure, so it is unit-tested. */
export const MASCOT_MOODS = ['happy', 'cheer', 'think', 'sad', 'sleep'] as const;
export type MascotMood = (typeof MASCOT_MOODS)[number];

export const MASCOT_VIEWBOX = { width: 120, height: 124 } as const;

/** Where each kind's face sits, and whether it stands on feet. */
export const MASCOT_SHAPE: Record<MascotKind, { faceY: number; feet: boolean; rim: string }> = {
  kett: { faceY: 76, feet: false, rim: 'M24 62 A38 38 0 0 1 52 39' },
  drop: { faceY: 84, feet: true, rim: 'M27 70 C32 52 46 32 56 18' },
  blaze: { faceY: 86, feet: true, rim: 'M26 66 C28 56 34 48 40 41' },
  iron: { faceY: 80, feet: true, rim: 'M19 52 A46 46 0 0 1 44 27' },
};

export interface MascotPose {
  eyes: { open: boolean; y: number; left: number; right: number; lookX: number; lookY: number };
  /** Closed eyes (cheer: happy arcs, sleep: resting arcs); '' when the eyes are open. */
  lids: string;
  brows: string;
  mouth: string;
  mouthFilled: boolean;
  cheeks: { y: number; left: number; right: number };
  arms: { left: string; right: string };
  hands: { left: [number, number]; right: [number, number] };
  tongue: string;
  tear: string;
}

export function mascotPose(kind: MascotKind, mood: MascotMood): MascotPose {
  const x = 60;
  const faceY = MASCOT_SHAPE[kind].faceY;
  const ey = faceY - 6;
  const left = x - 15;
  const right = x + 15;
  const open = mood === 'happy' || mood === 'sad' || mood === 'think';
  const [lookX, lookY] = mood === 'happy' ? [0, 1] : mood === 'sad' ? [0, 3.5] : mood === 'think' ? [3.5, -3.5] : [0, 0];
  const arc = (cx: number, up: boolean) => (up ? `M ${cx - 8} ${ey + 3} Q ${cx} ${ey - 8} ${cx + 8} ${ey + 3}` : `M ${cx - 8} ${ey} Q ${cx} ${ey + 7} ${cx + 8} ${ey}`);
  const lids = mood === 'cheer' ? `${arc(left, true)} ${arc(right, true)}` : mood === 'sleep' ? `${arc(left, false)} ${arc(right, false)}` : '';
  const brows =
    mood === 'sad'
      ? `M ${x - 25} ${ey - 13} L ${x - 9} ${ey - 18} M ${x + 9} ${ey - 18} L ${x + 25} ${ey - 13}`
      : mood === 'think'
        ? `M ${x - 24} ${ey - 16} L ${x - 8} ${ey - 16} M ${x + 8} ${ey - 21} L ${x + 24} ${ey - 18}`
        : kind === 'iron'
          ? `M ${x - 25} ${ey - 18} L ${x - 8} ${ey - 13} M ${x + 8} ${ey - 13} L ${x + 25} ${ey - 18}`
          : '';
  const my = faceY + 9;
  const mouth = {
    happy: `M ${x - 10} ${my} Q ${x} ${my + 10} ${x + 10} ${my}`,
    cheer: `M ${x - 12} ${my - 1} Q ${x} ${my + 20} ${x + 12} ${my - 1} Z`,
    sad: `M ${x - 9} ${my + 7} Q ${x} ${my - 1} ${x + 9} ${my + 7}`,
    think: `M ${x - 7} ${my + 4} L ${x + 7} ${my + 2}`,
    sleep: `M ${x - 4} ${my + 3} a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0`,
  }[mood];
  const ay = faceY + 12;
  const down = (s: -1 | 1) => `M ${x + s * 30} ${ay} Q ${x + s * 44} ${ay + 8} ${x + s * 42} ${ay + 22}`;
  const up = (s: -1 | 1) => `M ${x + s * 30} ${ay - 6} Q ${x + s * 46} ${ay - 18} ${x + s * 44} ${ay - 36}`;
  const leftUp = mood === 'cheer';
  const rightUp = mood === 'cheer' || mood === 'happy';
  const hand = (s: -1 | 1, raised: boolean): [number, number] => (raised ? [x + s * 44, ay - 36] : [x + s * 42, ay + 22]);
  return {
    eyes: { open, y: ey, left, right, lookX, lookY },
    lids,
    brows,
    mouth,
    mouthFilled: mood === 'cheer',
    cheeks: { y: faceY + 6, left: x - 27, right: x + 27 },
    arms: { left: leftUp ? up(-1) : down(-1), right: rightUp ? up(1) : down(1) },
    hands: { left: hand(-1, leftUp), right: hand(1, rightUp) },
    tongue: `M ${x - 6} ${my + 9} Q ${x} ${my + 4} ${x + 6} ${my + 9} Q ${x} ${my + 15} ${x - 6} ${my + 9} Z`,
    tear: `M ${x + 22} ${ey + 8} q 5 7 0 10 q -5 -3 0 -10Z`,
  };
}

/** Idle: a gentle bob. Cheering: a wiggle. None with reduced motion, or when `bob` is off. */
export function mascotMotion(mood: MascotMood, bob: boolean, reduced: boolean): 'bob' | 'wiggle' | 'none' {
  if (!bob || reduced) return 'none';
  return mood === 'cheer' ? 'wiggle' : 'bob';
}
