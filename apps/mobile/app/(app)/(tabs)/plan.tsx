import { Reveal, useFirstVisit } from '../../../src/motion';
import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { WEEKDAY_LABELS, WorkoutPlanSchema, formatReps, scheduleFor } from '@gymapp/shared';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { PlanGate } from '../../../src/home/PlanGate';
import { ScheduleSheet } from '../../../src/plan/ScheduleSheet';
import { PlanOutdatedCard } from '../../../src/profile/PlanOutdatedCard';
import { usePlanData, type PlanData } from '../../../src/home/usePlanData';
import { fonts, solidShadow, useTheme } from '../../../src/theme';
import { Button, Card, ListItem, ResponsiveGrid, PageHeader, Screen, Text } from '../../../src/ui';

const t = en.home;

function Plan({ data }: { data: PlanData }) {
  const { colors, spacing } = useTheme();
  const first = useFirstVisit('plan');
  const router = useRouter();
  const parsed = useMemo(() => WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan), [data]);
  const plan = parsed.success ? parsed.data : null;
  const weekdays = plan ? scheduleFor(plan.days.length, data.preferredDays, data.workoutSchedule) : [];
  const { reload } = usePlanData();
  const [editing, setEditing] = useState(false);
  const nameOf = (slug: string) => data.exerciseNames.get(slug) ?? slug;

  return (
    <Screen variant="dashboard" onRefresh={reload}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <PageHeader title={t.planTitle} />
          </View>
          {plan ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.schedule.action}
              onPress={() => setEditing(true)}
              style={{
                height: 40,
                paddingHorizontal: 14,
                borderRadius: 14,
                backgroundColor: colors.violetTint,
                alignItems: 'center',
                justifyContent: 'center',
                ...solidShadow(colors.violetShadow, 3),
              }}
            >
              <Text style={{ fontSize: 13, fontFamily: fonts.title, color: colors.violetText }}>{t.schedule.action}</Text>
            </Pressable>
          ) : null}
        </View>
        <PlanOutdatedCard />
        {plan ? (
          <ScheduleSheet visible={editing} onClose={() => setEditing(false)} data={data} dayNames={plan.days.map((d) => d.name)} onChanged={reload} />
        ) : null}
        <ResponsiveGrid gap={spacing.xl}>
        {plan?.days.map((d, i) => (
          <Reveal key={`${d.name}-${i}`} first={first} index={i}>
          <Card style={{ borderRadius: 22, padding: 14, gap: 8, ...solidShadow(colors.cardShadow, 4) }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View
                style={{
                  minWidth: 48,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: i === 0 ? colors.lime : i === 1 ? colors.violetTint : i === 2 ? colors.skyTint : colors.coralTint,
                }}
              >
                <Text style={{ fontSize: 12, fontFamily: fonts.title, color: i === 0 ? colors.onAccent : i === 1 ? colors.violetText : i === 2 ? colors.skyStrong : colors.coralStrong }}>
                  {WEEKDAY_LABELS[weekdays[i]]?.slice(0, 3).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading">{d.name}</Text>
                <Text variant="caption" tone="muted">{`${d.exercises.length} exercises`}</Text>
              </View>
            </View>
            {d.exercises.map((e) => (
              <ListItem
                key={e.exerciseSlug}
                title={nameOf(e.exerciseSlug)}
                subtitle={`${e.sets} × ${formatReps(e.repsMin, e.repsMax)}`}
                onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: e.exerciseSlug, day: String(i) } })}
                trailing={<Text variant="small" tone="accent">{en.exercise.open}</Text>}
                menu={[{ label: en.common.openItem, onPress: () => router.push({ pathname: '/exercise/[slug]', params: { slug: e.exerciseSlug, day: String(i) } }) }]}
              />
            ))}
          </Card>
          </Reveal>
        ))}
        </ResponsiveGrid>
        <Card style={{ borderRadius: 22, padding: 14, gap: 8, ...solidShadow(colors.cardShadow, 4) }}>
          <Text tone="muted">{t.update.hint}</Text>
          <Button label={t.update.action} variant="secondary" onPress={() => router.push('/update-plan')} />
        </Card>
        {plan ? (
          <View style={{ gap: spacing.xs }}>
            <Text variant="bodyStrong">{en.plan.preview.why}</Text>
            <Text tone="muted">{plan.rationale}</Text>
          </View>
        ) : null}
    </Screen>
  );
}

export default function PlanScreen() {
  return (
    <FocusFade>
      <PlanGate>{(data) => <Plan data={data} />}</PlanGate>
    </FocusFade>
  );
}
