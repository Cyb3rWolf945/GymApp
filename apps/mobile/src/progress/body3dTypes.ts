import type { BodyShape, MuscleId } from '@gymapp/shared';

/** `left` and `right` turn 45°; `spin` goes all the way round (again: stop). */
export type ViewCommand = { kind: 'front' | 'back' | 'reset' | 'left' | 'right' | 'spin'; n: number };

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
  onSelect: (muscle: MuscleId) => void;
  /** Front / Back / Reset buttons; `n` changes with every press so the same command can repeat. */
  command: ViewCommand | null;
  /** The scene is too slow on this device: the hero falls back to the 2D map. */
  onSlow: () => void;
  /** The goal as closed lines of (x, y), drawn dashed over the figure; none hides it. */
  outline?: readonly (readonly (readonly [number, number])[])[] | null;
  outlineColor: string;
  /** The colour of the spine and shoulder blades on the back. */
  lines: string;
  /** Called when a spin ends or is stopped by a touch. */
  onSpinEnd?: () => void;
  height: number;
  /** Filled by the scene with a function that returns the current view as a PNG data URL (null when it cannot). */
  captureRef?: { current: (() => string | null) | null };
}
