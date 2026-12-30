import { type ComponentProps } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Tabs, useRouter } from 'expo-router';
import { en } from '../copy/en';
import { useChunkyPress, useFeedback } from '../motion';
import { DEPTH, type Palette, type Scheme, fonts, solidShadow, useTheme } from '../theme';
import { Icon, type IconName, Text } from '../ui';
import { LOG_BUTTON_SIZE, TAB_BAR_HEIGHT, tabBadge, tabSlots } from './tabBarLogic';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The pill behind the active tab and the colour of its icon and label, one per tab. */
export function tabColors(c: Palette, scheme: Scheme, name: string): { pill: string; ink: string } {
  const dark = scheme === 'dark';
  const by: Record<string, { pill: string; ink: string }> = {
    index: { pill: c.violetTint, ink: c.violetText },
    plan: { pill: c.coralTint, ink: dark ? c.missed.title : c.coralStrong },
    nutrition: { pill: c.tealTint, ink: c.success },
    progress: { pill: c.skyTint, ink: dark ? c.info : c.skyStrong },
  };
  return by[name] ?? by.index;
}

/** The raised lime Log button: opens Quick log. */
export function LogButton({ size = LOG_BUTTON_SIZE }: { size?: number }) {
  const { colors } = useTheme();
  const router = useRouter();
  const press = useChunkyPress(DEPTH.card);
  const feedback = useFeedback();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={en.quickLog.title}
      onPress={() => {
        feedback('choice');
        router.push('/quick-log');
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={{ alignItems: 'center' }}
    >
      <Animated.View style={{ width: size, height: size, borderRadius: 22, borderWidth: 4, borderColor: colors.card, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: press.translateY }], ...solidShadow(colors.limeShadow, press.shadow) }}>
        <Icon name="add" size={30} color={colors.onAccent} />
      </Animated.View>
      <Text variant="caption2" style={{ color: colors.ink, fontFamily: fonts.title, marginTop: DEPTH.card }}>{en.quickLog.log}</Text>
    </Pressable>
  );
}

/**
 * The phone tab bar (docs/DESIGN.md §4): Today, Train, the raised Log button, Food, Progress. Labels always show and the active
 * tab has a pill in its own colour. Settings is not in the bar: it opens from the button on Today.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, icons }: BarProps & { icons: Record<string, [IconName, IconName]> }) {
  const { colors, scheme, radius, spacing } = useTheme();
  const bottom = useSafeAreaInsets().bottom;
  const slots = tabSlots(state.routes.map((r) => r.name));
  // The bar's soft top shadow: the page colour's own shadow, translucent. Built from the theme so no colour literal lives here.
  const alphaHex = Math.round(colors.shadow.sm * 255).toString(16).padStart(2, '0');
  const barShadow = { boxShadow: `0px -6px 24px 0px ${colors.shadow.color}${alphaHex}` } as const;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 6, paddingTop: spacing.sm, paddingBottom: bottom, backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, ...barShadow }}>
        {slots.map((name) => {
          if (name === null) {
            return (
              <View key="log" style={{ flex: 1, alignItems: 'center', marginTop: -30 }}>
                <LogButton />
              </View>
            );
          }
          const i = state.routes.findIndex((r) => r.name === name);
          const route = state.routes[i];
          const focused = state.index === i;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const [idle, active] = icons[route.name] ?? ['ellipse-outline', 'ellipse'];
          const badge = tabBadge(options.tabBarBadge);
          const look = tabColors(colors, scheme, name);
          const ink = focused ? look.ink : colors.muted;
          const press = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={badge ? `${label}, ${badge.text ? badge.text : 'new'}` : label}
              accessibilityState={{ selected: focused }}
              aria-selected={focused}
              onPress={press}
              style={{ flex: 1, minHeight: Math.max(76, TAB_BAR_HEIGHT), alignItems: 'center', gap: 3, paddingBottom: spacing.xs }}
            >
              <View style={{ width: 56, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? look.pill : 'transparent' }}>
                <Icon name={focused ? active : idle} size={24} color={ink} />
                {badge ? (
                  <View testID={`tab-badge-${route.name}`} style={{ position: 'absolute', top: -4, right: badge.text ? 0 : 8, minWidth: badge.text ? 16 : 9, height: badge.text ? 16 : 9, paddingHorizontal: badge.text ? 4 : 0, borderRadius: 8, backgroundColor: colors.systemRed, alignItems: 'center', justifyContent: 'center' }}>
                    {badge.text ? <Text variant="caption2" style={{ color: colors.onDanger, lineHeight: 14 }}>{badge.text}</Text> : null}
                  </View>
                ) : null}
              </View>
              <Text variant="caption2" style={{ color: ink, fontFamily: focused ? fonts.title : fonts.label }} numberOfLines={1}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
