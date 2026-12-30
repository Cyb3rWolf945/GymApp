import { Pressable, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '../auth/AuthProvider';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { CollapsedTitle } from './CollapsedTitle';
import { Icon } from './Icon';
import { Text } from './Text';
import { navKind, type NavKind } from './navHeaderLogic';
import { useBackLabel } from '../nav/navTrail';

const t = en.common.nav;

/**
 * The same header on every screen that is not a main tab: a back arrow (previous screen, or Home when the screen was
 * opened by a link with no history) and a Home action. Signed-out screens go to the start page instead. `Screen` shows it.
 */
export function useNavKind(): NavKind {
  const path = usePathname();
  const { session } = useAuth();
  return navKind(path, !!session);
}

export function NavHeader({ kind, title, collapsed = false }: { kind: Exclude<NavKind, 'none'>; title?: string | null; collapsed?: boolean }) {
  const { colors, spacing, radius, minTapTarget } = useTheme();
  const chunky = { ...solidShadow(colors.cardShadow, DEPTH.small), backgroundColor: colors.card, borderRadius: radius.sm } as const;
  const router = useRouter();
  const backText = useBackLabel(t.backLabel);
  const goHome = () => router.replace('/');
  const goBack = () => (router.canGoBack() ? router.back() : goHome());
  const box = { minHeight: minTapTarget, minWidth: minTapTarget, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', borderRadius: radius.pill } as const;
  return (
    <View testID="nav-header" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs }}>
      {/* The back control: a chevron and "Back" in a chunky rounded card button at the top left. */}
      <Pressable testID="nav-back" accessibilityRole="button" accessibilityLabel={t.back} onPress={goBack} hitSlop={4} style={[box, chunky, { gap: spacing.xs, paddingHorizontal: spacing.sm }]}>
        <Icon name="chevron-back" size={26} color={colors.ink} />
        <Text variant="body" style={{ color: colors.ink }}>{backText}</Text>
      </Pressable>
      {/* The small title of the bar, once the large one has scrolled away. */}
      {title ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 96, right: 96, alignItems: 'center' }}>
          <CollapsedTitle title={title} visible={collapsed} />
        </View>
      ) : null}
      <Pressable testID="nav-home" accessibilityRole="button" accessibilityLabel={kind === 'home' ? t.goHome : t.goStart} onPress={goHome} hitSlop={4} style={[box, { gap: spacing.xs, paddingHorizontal: spacing.md }]}>
        <Icon name={kind === 'home' ? 'home-outline' : 'compass-outline'} tone="accent" size={20} />
        <Text variant="bodyStrong" tone="accent">{kind === 'home' ? t.home : t.start}</Text>
      </Pressable>
    </View>
  );
}
