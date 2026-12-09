import { type ComponentProps, useMemo } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Tabs, useRouter } from 'expo-router';
import { buildToday } from '@gymapp/shared';
import { en } from '../copy/en';
import { usePlanData } from '../home/usePlanData';
import { fonts, useTheme } from '../theme';
import { HAIRLINE, Icon, type IconName, Material, Text } from '../ui';
import { useWorkout } from '../workout/WorkoutProvider';
import { TAB_BAR_HEIGHT, fabKind, tabBadge } from './tabBarLogic';
import { startInput } from './todayWorkout';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The round action above the bar, at the right: Start workout (or Resume), or Log weight when no workout is planned today. */
function Fab() {
  const { colors, radius, minTapTarget, elevation } = useTheme();
  const router = useRouter();
  const { state } = usePlanData();
  const { active, start } = useWorkout();
  const now = useMemo(() => new Date(), []);
  const workout = useMemo(() => {
    if (state.status !== 'ready') return null;
    const d = state.data;
    return buildToday({ workoutResult: d.workoutResult, nutritionResult: d.nutritionResult, preferredDays: d.preferredDays, workoutSchedule: d.workoutSchedule, date: now, exerciseNames: d.exerciseNames, exerciseBodyweight: d.exerciseBodyweight, recipes: d.recipes }).workout;
  }, [state, now]);
  if (state.status !== 'ready') return null;
  const open = !!active && !active.finishedAt;
  const today = workout?.kind === 'workout' ? workout : null;
  const kind = fabKind(!!today, open);
  const label = kind === 'resume' ? en.home.fab.resume : kind === 'start' ? en.home.fab.start : en.home.fab.logWeight;
  const icon: IconName = kind === 'weight' ? 'scale-outline' : 'play';
  const press = async () => {
    if (kind === 'weight') return router.push({ pathname: '/checkin', params: { planned: '0' } });
    if (kind === 'start' && today) await start(startInput(today));
    router.push('/workout');
  };
  const size = Math.max(minTapTarget + 8, 56);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} style={({ pressed }) => [{ width: size, height: size, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 }, elevation.mid]}>
      <Icon name={icon} size={26} color={colors.onAccent} />
    </Pressable>
  );
}

/**
 * The phone tab bar, like iOS: docked to the bottom edge, full width, a translucent blurred material (backdrop-filter on the web,
 * expo-blur on phones) with a hairline on top. Each tab is an icon with a small label; the active tab takes the tint colour with a
 * filled icon, and a tab can carry a badge (`tabBarBadge`). Content scrolls under it. The round action floats above it.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, icons }: BarProps & { icons: Record<string, [IconName, IconName]> }) {
  const { colors, spacing, minTapTarget } = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <View pointerEvents="box-none" style={{ alignItems: 'flex-end', paddingRight: spacing.lg, paddingBottom: spacing.md }}>
        <Fab />
      </View>
      <Material thickness="thick" style={{ flexDirection: 'row', borderTopWidth: HAIRLINE, borderTopColor: colors.separator, paddingBottom: bottom }}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [idle, active] = icons[route.name] ?? ['ellipse-outline', 'ellipse'];
          const badge = tabBadge(options.tabBarBadge);
          const press = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigateToTab(route.key);
          };
          const tint = focused ? colors.tint : colors.secondaryLabel;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={badge ? `${label}, ${badge.text ? badge.text : 'new'}` : label}
              accessibilityState={{ selected: focused }}
              aria-selected={focused}
              onPress={press}
              style={{ flex: 1, minHeight: Math.max(minTapTarget, TAB_BAR_HEIGHT), alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: spacing.xs, paddingBottom: 2 }}
            >
              <View>
                <Icon name={focused ? active : idle} size={24} color={tint} />
                {badge ? (
                  <View testID={`tab-badge-${route.name}`} style={{ position: 'absolute', top: -4, right: badge.text ? -10 : -3, minWidth: badge.text ? 16 : 9, height: badge.text ? 16 : 9, paddingHorizontal: badge.text ? 4 : 0, borderRadius: 8, backgroundColor: colors.systemRed, alignItems: 'center', justifyContent: 'center' }}>
                    {badge.text ? <Text variant="caption2" style={{ color: colors.onDanger, fontSize: 10, lineHeight: 12 }}>{badge.text}</Text> : null}
                  </View>
                ) : null}
              </View>
              <Text variant="caption2" style={{ color: tint, ...(Platform.OS === 'ios' ? { fontWeight: '600' as const } : { fontFamily: fonts.uiSemiBold }) }} numberOfLines={1}>{label}</Text>
            </Pressable>
          );
        })}
      </Material>
    </View>
  );
}
