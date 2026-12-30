import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { type BodyShape, bodyShape } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { webglAvailable } from '../progress/BodyHero';
import { mixColors, useTheme } from '../theme';
import { Text } from '../ui';

const Body3D = lazy(() => import('../progress/Body3D'));
const HEIGHT = 260;
const NO_SCORES = new Map();

/** The person's body as the answers change: the 3D mannequin where it can be drawn, a flat figure with the same proportions otherwise. */
export function BodyPreview({ sex, heightCm, weightKg }: { sex?: string; heightCm?: number; weightKg?: number }) {
  const { colors, radius, spacing } = useTheme();
  const reduced = useReducedMotion();
  const [canGl, setCanGl] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => setCanGl(webglAvailable()), []);
  const shape = useMemo(() => bodyShape({ heightCm, weightKg, sex }), [heightCm, weightKg, sex]);
  const flat = <FlatBody shape={shape} />;
  return (
    <View testID="body-preview" accessible accessibilityRole="image" accessibilityLabel={en.onboarding.bodyPreview} style={{ borderRadius: radius.xl, backgroundColor: colors.violetTint, padding: spacing.sm, alignItems: 'center' }}>
      {canGl && !reduced && !slow ? (
        <View style={{ height: HEIGHT, alignSelf: 'stretch' }}>
          <Suspense fallback={flat}>
            <Body3D
              scores={NO_SCORES}
              heat={colors.heat}
              muscleBase={colors.bodyMuscle}
              figure={colors.bodyFigure}
              lines={colors.bodyLines}
              outlineColor={colors.limeShadow}
              background={colors.violetTint}
              highlight={colors.card}
              glow={mixColors(colors.violetTint, colors.violet, 0.2)}
              shape={shape}
              selected={null}
              onSelect={() => undefined}
              command={null}
              onSlow={() => setSlow(true)}
              height={HEIGHT}
            />
          </Suspense>
        </View>
      ) : (
        flat
      )}
      <Text variant="caption" style={{ color: colors.violetText }}>{en.onboarding.bodyPreview}</Text>
    </View>
  );
}

/** A simple front view: shoulders, hips and height follow the shape. */
function FlatBody({ shape }: { shape: BodyShape }) {
  const { colors } = useTheme();
  const c = 60;
  const shoulders = 26 * shape.upper;
  const waist = 17 * ((shape.upper + shape.lower) / 2);
  const hips = 22 * shape.lower;
  const limb = 12 * shape.upper;
  return (
    <View testID={`body-figure-${shape.upper.toFixed(2)}-${shape.height.toFixed(2)}`} style={{ height: HEIGHT, justifyContent: 'flex-end' }}>
      <Svg width={(HEIGHT * shape.height * 0.88 * 120) / 240} height={HEIGHT * shape.height * 0.88} viewBox="0 0 120 240" aria-hidden>
        <Circle cx={c} cy={24} r={18} fill={colors.violet} />
        <Path d={`M${c - shoulders} 52 Q${c} 42 ${c + shoulders} 52 L${c + waist} 100 L${c + hips} 130 L${c - hips} 130 L${c - waist} 100 Z`} fill={colors.violet} />
        <Rect x={c - shoulders - limb} y={52} width={limb} height={80} rx={limb / 2} fill={colors.violetDeep} />
        <Rect x={c + shoulders} y={52} width={limb} height={80} rx={limb / 2} fill={colors.violetDeep} />
        <Rect x={c - hips} y={124} width={hips - 2} height={108} rx={(hips - 2) / 2} fill={colors.violetDeep} />
        <Rect x={c + 2} y={124} width={hips - 2} height={108} rx={(hips - 2) / 2} fill={colors.violetDeep} />
      </Svg>
    </View>
  );
}
