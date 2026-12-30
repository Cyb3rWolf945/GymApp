import { ActivityIndicator, View } from 'react-native';
import { type CoachStyle, coachMascot } from '@gymapp/shared';
import { en } from '../copy/en';
import { PopIn } from '../motion';
import { DEPTH, type Palette, solidShadow, useTheme } from '../theme';
import { Icon, Mascot, ProgressBar, Text } from '../ui';
import { type BuildStep, buildProgress, currentStep } from './buildSteps';
import type { PlanNumbers } from './usePlanNumbers';

const t = en.plan.generating;

/** One chip per step, shown when that step is done. */
const chips = (c: Palette, n: PlanNumbers | null) => [
  { step: 'calories', label: n ? t.caloriesDone(n.kcal.toLocaleString('en-US')) : null, tint: c.coralTint },
  { step: 'exercises', label: n ? t.chips.workouts(n.workouts) : null, tint: c.violetTint },
  { step: 'meals', label: n ? t.chips.protein(n.proteinG) : null, tint: c.skyTint },
  { step: 'shopping', label: n?.meals ? t.chips.meals(n.meals) : null, tint: c.tealTint },
  { step: 'check', label: t.chips.checked, tint: c.sunTint },
];

/**
 * "Building your plan…": the coach thinking (cheering once it is ready) with a line per step, the progress bar, the five steps
 * and the results popping in as they finish.
 */
export function BuildingPlan({ steps, ready = false, cheer, numbers, style }: { steps: BuildStep[]; /** The plan is made: says so, and the coach cheers. */ ready?: boolean; /** The coach cheers with this line before the plan itself is made (the numbers are in; an account is next). */ cheer?: string | null; numbers: PlanNumbers | null; style?: CoachStyle | string | null }) {
  const { colors, radius, spacing } = useTheme();
  const kind = coachMascot(style);
  const at = currentStep(steps);
  const done = new Set(steps.filter((s) => s.state === 'done').map((s) => s.id));
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <View accessibilityLiveRegion="polite" testID="build-bubble" style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.card, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
          <Text variant="footnote" tone="accent2">{ready ? t.say.done : (cheer ?? t.say.steps[Math.min(at, t.say.steps.length - 1)])}</Text>
        </View>
        <Mascot kind={kind} mood={ready || cheer ? 'cheer' : 'think'} size={150} />
      </View>
      <Text variant="display" accessibilityRole="header" style={{ textAlign: 'center' }}>{ready ? t.ready : t.title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm }}>
        {chips(colors, numbers).map((c) =>
          c.label && done.has(c.step as BuildStep['id']) ? (
            <PopIn key={c.step} active>
              <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: c.tint }}>
                <Text variant="footnote">{c.label}</Text>
              </View>
            </PopIn>
          ) : null,
        )}
      </View>
      <ProgressBar step={Math.round(buildProgress(steps) * steps.length)} total={steps.length} label={t.progress(Math.round(buildProgress(steps) * 100))} />
      <View accessibilityRole="list" style={{ borderRadius: radius.lg, backgroundColor: colors.card, paddingHorizontal: spacing.lg, marginBottom: DEPTH.card, ...solidShadow(colors.cardShadow, DEPTH.card) }}>
        {steps.map((s) => (
          <View key={s.id} accessibilityLabel={`${t.steps[s.id]} ${s.state === 'done' ? 'done' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 46 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: s.state === 'done' ? colors.lime : s.state === 'active' ? colors.violet : colors.track }}>
              {s.state === 'done' ? <Icon name="checkmark" size={18} color={colors.onAccent} /> : s.state === 'active' ? <ActivityIndicator size="small" color={colors.onViolet} /> : null}
            </View>
            <Text variant="bodyStrong" tone={s.state === 'pending' ? 'muted' : 'default'} style={{ flex: 1 }}>{t.steps[s.id]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
