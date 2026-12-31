import { type ColorValue, View } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import type { TourPage } from '@gymapp/shared';
import { PageTour } from '../../../src/tour/PageTour';
import { PlanDataProvider } from '../../../src/home/usePlanData';
import { LogButton, TabBar } from '../../../src/nav/TabBar';
import { TAB_BAR_INSET } from '../../../src/nav/tabBarLogic';
import { TabBarInsetContext } from '../../../src/nav/tabBarState';
import { HAIRLINE, Icon, type IconName } from '../../../src/ui';
import { en } from '../../../src/copy/en';
import { SIDE_NAV_WIDTH, fonts, useBreakpoint, useTheme } from '../../../src/theme';

const t = en.home.tabs;

/** Outline when idle, filled when active. */
const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home-outline', 'home'],
  plan: ['barbell-outline', 'barbell'],
  nutrition: ['restaurant-outline', 'restaurant'],
  progress: ['stats-chart-outline', 'stats-chart'],
  settings: ['settings-outline', 'settings'],
};
const TAB_TOURS: Record<string, TourPage> = { '/': 'today', '/plan': 'plan', '/nutrition': 'nutrition', '/progress': 'progress', '/settings': 'settings' };
const tabIcon = (name: keyof typeof ICONS) => ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => <Icon name={ICONS[name][focused ? 1 : 0]} size={size} color={color as string} />;

/**
 * The same five tabs everywhere. On phones (`compact`) they are an iOS tab bar docked at the bottom, with the Log button in the middle (`TabBar`). From 600 px wide
 * (tablets, desktop web) they become a left sidebar in the iOS sidebar style (a grouped surface, the selected row tinted) with the same labels, and the content fills the rest of the width.
 */
export default function TabsLayout() {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const bp = useBreakpoint();
  const side = bp !== 'compact';
  const pathname = usePathname().replace(/\/$/, '') || '/';
  const tour = TAB_TOURS[pathname];
  // Settings is a full-screen subpage on phones (the mockup has a back arrow, not the tab bar).
  const hideBar = !side && pathname === '/settings';
  return (
    <PlanDataProvider>
      {tour ? <PageTour key={tour} page={tour} /> : null}
      <TabBarInsetContext.Provider value={side || hideBar ? 0 : TAB_BAR_INSET}>
      <Tabs
        tabBar={side ? undefined : hideBar ? () => null : (props) => <TabBar {...props} icons={ICONS} />}
        screenOptions={{
          headerShown: false,
          // The scene behind each tab: the theme background, so the cross-fade between tabs never passes through another colour.
          sceneStyle: { backgroundColor: colors.background },
          tabBarPosition: side ? 'left' : 'bottom',
          tabBarActiveTintColor: colors.tint,
          tabBarInactiveTintColor: colors.secondaryLabel,
          tabBarActiveBackgroundColor: side ? colors.accentSubtle : undefined,
          tabBarStyle: side
            ? { backgroundColor: colors.secondaryGroupedBackground, borderRightColor: colors.separator, borderRightWidth: HAIRLINE, width: SIDE_NAV_WIDTH[bp], minWidth: SIDE_NAV_WIDTH[bp], maxWidth: SIDE_NAV_WIDTH[bp], paddingTop: spacing.xl }
            : { backgroundColor: colors.secondaryGroupedBackground, borderTopColor: colors.separator, height: minTapTarget + 24, paddingTop: spacing.xs },
          // In the rail the label is the tap target: line height plus padding makes it at least `minTapTarget` tall.
          tabBarLabelStyle: side ? { fontFamily: fonts.label, fontSize: 17, lineHeight: 24, paddingVertical: (minTapTarget - 24) / 2, textAlign: 'left' } : { fontFamily: fonts.label, fontSize: 11 },
          tabBarItemStyle: side
            ? { justifyContent: 'center', alignItems: 'stretch', minHeight: minTapTarget, paddingHorizontal: spacing.lg, marginHorizontal: spacing.sm, marginBottom: spacing.xs, borderRadius: radius.md }
            : { justifyContent: 'center', minHeight: minTapTarget },
        }}
      >
        <Tabs.Screen name="index" options={{ title: t.today, tabBarIcon: tabIcon('index') }} />
        <Tabs.Screen name="plan" options={{ title: t.plan, tabBarIcon: tabIcon('plan') }} />
        <Tabs.Screen name="nutrition" options={{ title: t.nutrition, tabBarIcon: tabIcon('nutrition') }} />
        <Tabs.Screen name="progress" options={{ title: t.progress, tabBarIcon: tabIcon('progress') }} />
        <Tabs.Screen name="settings" options={{ title: t.settings, tabBarIcon: tabIcon('settings') }} />
      </Tabs>
      {side ? (
        <View style={{ position: 'absolute', left: 0, bottom: spacing.xl, width: SIDE_NAV_WIDTH[bp], alignItems: 'center' }}>
          <LogButton />
        </View>
      ) : null}
      </TabBarInsetContext.Provider>
    </PlanDataProvider>
  );
}
