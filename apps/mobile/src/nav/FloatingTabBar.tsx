import { type ComponentProps, useEffect, useMemo, useRef } from 'react';
import { Animated, Platform, Pressable, View } from 'react-native';
import { type Tabs, useRouter } from 'expo-router';
import { buildToday } from '@gymapp/shared';
import { en } from '../copy/en';
import { usePlanData } from '../home/usePlanData';
import { durationFor, easing, useReducedMotion } from '../motion';
import { fonts, useTheme } from '../theme';
import { Icon, type IconName, Text } from '../ui';
import { useWorkout } from '../workout/WorkoutProvider';
import { fabKind } from './tabBarLogic';
import { showTabBar, useTabBarVisible } from './tabBarState';
import { startInput } from './todayWorkout';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The round action beside the bar: Start workout (or Resume), or Log weight when no workout is planned today. */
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
  const label = kind === 'resume' ? en.workout.resume : kind === 'start' ? en.home.startWorkout : en.home.fabLogWeight;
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
 * The phone tab bar: a floating, translucent pill (blurred where the browser can) with icon and label, the active tab in the
 * accent colour with a filled icon, and a round action beside it. It slides away while the page scrolls down and returns on the
 * way up; with reduced motion it stays put.
 */
export function FloatingTabBar({ state, descriptors, emitter, navigateToTab, icons }: BarProps & { icons: Record<string, [IconName, IconName]> }) {
  const { colors, radius, spacing, minTapTarget, elevation } = useTheme();
  const reduced = useReducedMotion();
  const visible = useTabBarVisible() || reduced;
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const to = visible ? 0 : 140;
    if (reduced) y.setValue(0);
    else Animated.timing(y, { toValue: to, duration: durationFor('base', false), easing: easing('standard'), useNativeDriver: true }).start();
  }, [visible, reduced, y]);
  // A new tab starts with the bar showing.
  useEffect(() => showTabBar(), [state.index]);
  const blur = Platform.OS === 'web' ? ({ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' } as object) : null;
  return (
    <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, transform: [{ translateY: y }] }}>
      <View style={[{ flex: 1, flexDirection: 'row', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }, blur, elevation.high]}>
        {/* The translucent fill sits on its own layer so the icons and labels keep full strength. */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, opacity: 0.86 }} />
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [idle, active] = icons[route.name] ?? ['ellipse-outline', 'ellipse'];
          const press = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: focused }} aria-selected={focused} onPress={press} style={{ flex: 1, minHeight: minTapTarget + 8, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: spacing.xs }}>
              <Icon name={focused ? active : idle} size={22} color={focused ? colors.accentText : colors.muted} />
              <Text variant="caption" style={{ color: focused ? colors.accentText : colors.muted, fontFamily: fonts.uiSemiBold }} numberOfLines={1}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Fab />
    </Animated.View>
  );
}
