import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { type Development, type MuscleId, bodyShape, drawnMuscles, muscleLabel } from '@gymapp/shared';
import { en } from '../copy/en';
import { useFeedback, useReducedMotion } from '../motion';
import { mixColors, useTheme } from '../theme';
import { Button, Card, Chip, ListItem, Skeleton, Text, useToast } from '../ui';
import { shareImageBlob } from '../workout/shareImage';
import { BODY_CARD_FILE, renderBodyCard } from './shareBody';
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
export function BodyHero({ development, before, selected, onSelect, weightKg }: { development: Development; /** The same scores four weeks ago: a Now / 4 weeks ago toggle appears when there is something to compare. */ before?: Development; selected: MuscleId | null; onSelect: (m: MuscleId) => void; weightKg?: number | null }) {
  const profile = useBodyProfile();
  const shape = useMemo(() => bodyShape({ heightCm: profile.heightCm, weightKg, sex: profile.sex }), [profile.heightCm, profile.sex, weightKg]);
  const { colors, spacing, radius } = useTheme();
  const reduced = useReducedMotion();
  const [slow, setSlow] = useState(false);
  const [command, setCommand] = useState<ViewCommand | null>(null);
  const [view, setView] = useState<'front' | 'back'>('front');
  const feedback = useFeedback();
  const toast = useToast();
  const captureRef = useRef<(() => string | null) | null>(null);
  const [compare, setCompare] = useState<'now' | 'before'>('now');
  const [sharing, setSharing] = useState(false);
  const [canGl, setCanGl] = useState(false);
  useEffect(() => setCanGl(webglAvailable()), []);
  const use3D = canGl && !reduced && !slow && !forcedFlat();
  const canCompare = !!before && !before.empty;
  const shown = canCompare && compare === 'before' ? before : development;
  const share = async () => {
    const url = captureRef.current?.();
    if (!url) return toast.show(p.shareError, 'error');
    setSharing(true);
    const blob = await renderBodyCard(url, { brand: en.workout.summary.shareCard.brand, headline: p.shareHeadline, caption: p.strongest(names(development.top)) });
    const outcome = blob ? await shareImageBlob(blob, p.shareText, BODY_CARD_FILE) : 'failed';
    setSharing(false);
    if (outcome === 'downloaded') toast.show(p.shareSaved, 'success');
    else if (outcome === 'failed') toast.show(p.shareError, 'error');
  };

  // Without 3D: every muscle as a list, most developed first, with the same ramp colour as a dot. Untrained ones open too.
  const flatList = useMemo(
    () => drawnMuscles().map((id) => [id, shown.scores.get(id) ?? 0] as const).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    [shown.scores],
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
                  scores={shown.scores}
                  captureRef={captureRef}
                  heat={colors.heat}
                  // Lit from the front, a dark grey would vanish on a dark card: the bare figure and the untrained muscles are mid greys.
                  muscleBase={mixColors(colors.surfaceAlt, colors.text, 0.3)}
                  figure={mixColors(colors.surfaceAlt, colors.text, 0.5)}
                  background={colors.surface}
                  highlight={colors.text}
                  glow={mixColors(colors.surface, colors.accentText, 0.16)}
                  shape={shape}
                  selected={selected}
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
              {canCompare ? (
                <View accessibilityRole="radiogroup" accessibilityLabel={p.compareLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <Chip label={p.compareNow} selected={compare === 'now'} onPress={() => setCompare('now')} />
                  <Chip label={p.compareBefore} selected={compare === 'before'} onPress={() => setCompare('before')} />
                </View>
              ) : null}
              <Button label={p.share} variant="secondary" loading={sharing} onPress={() => void share()} />
            </>
          ) : (
            <View testID="development-list">
              {flatList.map(([id, score]) => (
                <ListItem
                  key={id}
                  title={muscleLabel(id)}
                  leading={<View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: heatPaint(score, colors.heat).fill }} />}
                  onPress={() => {
                    feedback('selection');
                    onSelect(id);
                  }}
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
