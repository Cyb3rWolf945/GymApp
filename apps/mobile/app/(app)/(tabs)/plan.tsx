import { Reveal, useFirstVisit } from '../../../src/motion';
import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { WEEKDAY_LABELS, WorkoutPlanSchema, formatReps, scheduleFor } from '@gymapp/shared';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { PlanGate } from '../../../src/home/PlanGate';
import { ScheduleSheet } from '../../../src/plan/ScheduleSheet';
import { PlanOutdatedCard } from '../../../src/profile/PlanOutdatedCard';
import { usePlanData, type PlanData } from '../../../src/home/usePlanData';
import { useTheme } from '../../../src/theme';
import { Button, Card, ListItem, ResponsiveGrid, PageHeader, Screen, Text } from '../../../src/ui';

const t = en.home;

function Plan({ data }: { data: PlanData }) {
  const { spacing } = useTheme();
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
        <PageHeader title={t.planTitle} />
        <PlanOutdatedCard />
        <Card style={{ gap: spacing.sm }}>
          <Text tone="muted">{t.update.hint}</Text>
          <Button label={t.update.action} variant="secondary" onPress={() => router.push('/update-plan')} />
        </Card>
        {plan ? (
          <Card style={{ gap: spacing.sm }}>
            <Text tone="muted">{t.schedule.hint}</Text>
            <Button label={t.schedule.action} variant="secondary" onPress={() => setEditing(true)} />
            <ScheduleSheet visible={editing} onClose={() => setEditing(false)} data={data} dayNames={plan.days.map((d) => d.name)} onChanged={reload} />
          </Card>
        ) : null}
        <ResponsiveGrid gap={spacing.xl}>
        {plan?.days.map((d, i) => (
          <Reveal key={`${d.name}-${i}`} first={first} index={i}>
          <Card style={{ gap: spacing.sm }}>
            <Text variant="small" tone="muted">{WEEKDAY_LABELS[weekdays[i]]}</Text>
            <Text variant="heading">{d.name}</Text>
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
