import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { bodyShape } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { webglAvailable } from '../progress/BodyHero';
import { mixColors, useTheme } from '../theme';
import { BodyFig, Text } from '../ui';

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
  const flat = <BodyFig kg={weightKg ?? 70} sex={sex} tone="violet" height={HEIGHT} testID={`body-figure-${shape.upper.toFixed(2)}-${shape.height.toFixed(2)}`} />;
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
