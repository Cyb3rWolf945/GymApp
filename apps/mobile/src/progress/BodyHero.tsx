import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { type Development, type MuscleId, bodyShape, drawnMuscles, muscleLabel } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { mixColors, useTheme } from '../theme';
import { Button, Card, Chip, ListItem, Skeleton, Text } from '../ui';
import { heatPaint } from './heat';
import type { ViewCommand } from './body3dTypes';
import { useBodyProfile } from './useBodyProfile';

const p = en.home.progress.hero;

// The 3D scene (three.js) is a separate chunk, fetched only when the hero is about to show it: never in the initial bundle.
const Body3D = lazy(() => import('./Body3D'));

const HEIGHT = 360;

/** True when this browser can make a WebGL context. */
export function webglAvailable(): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** `?map=2d` forces the flat map (tests, and anyone whose device struggles with 3D). */
const forcedFlat = (): boolean => Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]map=2d\b/.test(window.location.search);

const names = (ids: readonly MuscleId[]) => ids.map((id) => muscleLabel(id)).join(', ');

/**
 * The top of Progress: a 3D body coloured by how developed each muscle is, with the strongest areas under it. Where 3D is not
 * available (phones for now, no WebGL, reduced motion, a slow device, or `?map=2d`) it shows the 2D map with the same colours.
 */
/** `weightKg` is the latest logged weight: the figure's build follows it, and updates when a new one is logged. */
export function BodyHero({ development, selected, onSelect, weightKg }: { development: Development; selected: MuscleId | null; onSelect: (m: MuscleId) => void; weightKg?: number | null }) {
  const profile = useBodyProfile();
  const shape = useMemo(() => bodyShape({ heightCm: profile.heightCm, weightKg, sex: profile.sex }), [profile.heightCm, profile.sex, weightKg]);
  const { colors, spacing, radius } = useTheme();
  const reduced = useReducedMotion();
  const [slow, setSlow] = useState(false);
  const [command, setCommand] = useState<ViewCommand | null>(null);
  const [view, setView] = useState<'front' | 'back'>('front');
  const [canGl, setCanGl] = useState(false);
  useEffect(() => setCanGl(webglAvailable()), []);
  const use3D = canGl && !reduced && !slow && !forcedFlat();

  // Without 3D: every muscle as a list, most developed first, with the same ramp colour as a dot. Untrained ones open too.
  const flatList = useMemo(
    () => drawnMuscles().map((id) => [id, development.scores.get(id) ?? 0] as const).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    [development.scores],
  );
  const send = (kind: ViewCommand['kind']) => {
    setCommand((c) => ({ kind, n: (c?.n ?? 0) + 1 }));
    if (kind !== 'reset') setView(kind);
  };

  return (
    <Card style={{ gap: spacing.sm }} testID="body-hero">
      <Text variant="heading">{p.title}</Text>
      {development.empty ? (
        <Text tone="muted">{p.empty}</Text>
      ) : (
        <>
          <Text tone="muted">{use3D ? p.body : p.bodyFlat}</Text>
          {use3D ? (
            <>
              <Suspense fallback={<View accessible accessibilityLabel={p.loading} style={{ height: HEIGHT, justifyContent: 'center' }}><Skeleton height={HEIGHT} radius={radius.md} /></View>}>
                <Body3D
                  scores={development.scores}
                  heat={colors.heat}
                  // Lit from the front, a dark grey would vanish on a dark card: the bare figure and the untrained muscles are mid greys.
                  muscleBase={mixColors(colors.surfaceAlt, colors.text, 0.3)}
                  figure={mixColors(colors.surfaceAlt, colors.text, 0.5)}
                  background={colors.surface}
                  highlight={colors.text}
                  glow={mixColors(colors.surface, colors.accentText, 0.16)}
                  shape={shape}
                  selected={selected}
                  label={selected ? p.selectedLabel(muscleLabel(selected), Math.round((development.scores.get(selected) ?? 0) * 100)) : null}
                  onSelect={onSelect}
                  command={command}
                  onSlow={() => setSlow(true)}
                  height={HEIGHT}
                />
              </Suspense>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <Chip label={p.front} selected={view === 'front'} onPress={() => send('front')} />
                <Chip label={p.back} selected={view === 'back'} onPress={() => send('back')} />
                <Button label={p.reset} variant="ghost" onPress={() => send('reset')} />
              </View>
            </>
          ) : (
            <View testID="development-list">
              {flatList.map(([id, score]) => (
                <ListItem
                  key={id}
                  title={muscleLabel(id)}
                  leading={<View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: heatPaint(score, colors.heat).fill }} />}
                  onPress={() => onSelect(id)}
                />
              ))}
            </View>
          )}
          {/* The key: the ramp from least to most developed. */}
          <View testID="development-legend" accessible={false} style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              {[0, 0.25, 0.5, 0.75, 1].map((s) => (
                <View key={s} style={{ flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: heatPaint(s, colors.heat).fill }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text variant="small" tone="muted">{p.legendLeast}</Text>
              <Text variant="small" tone="muted">{p.legendMost}</Text>
            </View>
          </View>
          <Text variant="bodyStrong" testID="development-top">{p.strongest(names(development.top))}</Text>
          <Text tone="muted" testID="development-room">{p.room(names(development.roomToGrow))}</Text>
        </>
      )}
    </Card>
  );
}
