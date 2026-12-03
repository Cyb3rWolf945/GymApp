import type { BodyShape, MuscleId } from '@gymapp/shared';

export type ViewCommand = { kind: 'front' | 'back' | 'reset'; n: number };

export interface Body3DProps {
  /** 0 to 1 per muscle (the development score). */
  scores: ReadonlyMap<MuscleId, number>;
  /** The heat ramp colours (hex), from "least" to "most". */
  heat: readonly string[];
  /** Colour of a muscle with no score, and of the bare figure. */
  muscleBase: string;
  figure: string;
  background: string;
  /** The glow of the selected muscle. */
  highlight: string;
  /** A soft tint of the brand colour: the floor glow, the rim light and the middle of the background. */
  glow: string;
  /** The person's proportions (height, build, sex): the figure is scaled to match. */
  shape: BodyShape;
  selected: MuscleId | null;
  /** The floating label over the selected muscle (name and a short stat), or null. */
  label?: string | null;
  onSelect: (muscle: MuscleId) => void;
  /** Front / Back / Reset buttons; `n` changes with every press so the same command can repeat. */
  command: ViewCommand | null;
  /** The scene is too slow on this device: the hero falls back to the 2D map. */
  onSlow: () => void;
  height: number;
}
