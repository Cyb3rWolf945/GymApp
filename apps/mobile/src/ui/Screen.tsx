import { type ComponentRef, type ReactNode, type Ref, useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle, useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CollapsedTitle } from './CollapsedTitle';
import { Material } from './Material';
import { NavHeader, useNavKind } from './NavHeader';
import { PrimaryScope } from './primaryAction';
import { ScreenTitleContext } from './screenTitle';
import { ScreenTransition } from '../motion';
import { EdgeSwipeBack } from '../nav/EdgeSwipeBack';
import { titleCollapsed } from '../nav/iosNavLogic';
import { rememberTitle } from '../nav/navTrail';
import { useTabBarInset } from '../nav/tabBarState';
import { CONTENT_MAX_WIDTH, type ContentVariant, DEPTH, SCREEN_PADDING, solidShadow, useBreakpoint, useTheme } from '../theme';
import { HAIRLINE } from './Separator';

interface Props {
  /** `reading` caps the content at about 720 px, `dashboard` at about 1200 px. */
  variant?: ContentVariant;
  /** Scroll the content (default). Pass false for screens that manage their own scrolling. */
  scroll?: boolean;
  /** Centre the content vertically when it is shorter than the screen (sign-in, generating, empty states). */
  center?: boolean;
  /** From `medium` up, put the content in a card (surface colour, border, rounded) instead of on the bare background. */
  framed?: boolean;
  /** Stays above the scrolling content (e.g. a progress indicator). Same width and padding as the content. */
  header?: ReactNode;
  /** Stays below the scrolling content (e.g. the main button). Same width and padding as the content. */
  footer?: ReactNode;
  /** Keep the keyboard open when tapping buttons (screens with text fields). */
  keyboardTaps?: boolean;
  /** Ref to the scroll area, for screens that scroll to something (the first field with an error). */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  /** Pull to refresh (the native refresh control) on screens that load data. Runs the reload; the spinner shows for at least a moment. */
  onRefresh?: () => void | Promise<void>;
  /** Paints the status bar area, for a screen whose top block is a colour that reaches the edge. */
  topColor?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Below this window height (px) a screen's footer scrolls with its content instead of staying pinned. */
export const SHORT_SCREEN_HEIGHT = 500;
/** The refresh spinner stays at least this long (ms), so a fast reload still reads as done. */
const REFRESH_MINIMUM = 600;

/**
 * The page frame: dark background, safe areas, and content centred with a maximum width and padding that grows with
 * the breakpoint. On phones (`compact`) the content is as wide as the screen with the same 24 px padding screens
 * already use, so nothing changes there.
 */
export function Screen({ variant = 'reading', scroll = true, center = false, framed = false, header, footer, keyboardTaps = false, scrollRef, onRefresh, topColor, children, style }: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? () => {
        setRefreshing(true);
        void Promise.all([Promise.resolve(onRefresh()).catch(() => undefined), new Promise((r) => setTimeout(r, REFRESH_MINIMUM))]).then(() => setRefreshing(false));
      }
    : null;
  const { colors, radius, spacing } = useTheme();
  const bp = useBreakpoint();
  // A short screen (a phone held sideways): a pinned footer would take most of the height, so it scrolls with the content instead.
  const short = useWindowDimensions().height < SHORT_SCREEN_HEIGHT;
  const nav = useNavKind();
  // Under the tab bar (phone tabs) the content scrolls on past the bar.
  const inset = useTabBarInset();
  // The large page title (`PageHeader`) tells the screen its text; once the page has scrolled past it the bar shows it small.
  const [title, setTitleState] = useState<string | null>(null);
  const path = usePathname();
  const setTitle = useCallback(
    (next: string | null) => {
      rememberTitle(path, next);
      setTitleState(next);
    },
    [path],
  );
  const [collapsed, setCollapsed] = useState(false);
  const collapsedRef = useRef(false);
  const top = useSafeAreaInsets().top;
  const card = framed && bp !== 'compact';
  const width = { width: '100%', maxWidth: CONTENT_MAX_WIDTH[variant] } as const;
  const inner = (
    <View
      style={[
        { ...width, padding: SCREEN_PADDING[bp], gap: spacing.xl },
        card && { backgroundColor: colors.card, borderRadius: radius.xl, marginVertical: spacing.xl, ...solidShadow(colors.cardShadow, DEPTH.card) },
        style,
      ]}
    >
      {children}
    </View>
  );
  // The header and footer sit outside the scroll area: same column, same padding.
  const edge = (node: ReactNode, top: boolean) =>
    node ? (
      <View style={{ alignItems: 'center' }}>
        <View style={{ ...width, padding: SCREEN_PADDING[bp], paddingTop: top ? SCREEN_PADDING[bp] : undefined, paddingBottom: top ? 0 : undefined, gap: spacing.sm }}>{node}</View>
      </View>
    ) : null;
  return (
    <ScreenTransition>
    <ScreenTitleContext.Provider value={setTitle}>
    <PrimaryScope>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* A soft glow of the secondary accent behind the top of the screen: depth, not decoration you read. */}
      <LinearGradient pointerEvents="none" colors={[...colors.gradient.glow]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 320 }} />
      {topColor && top > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: topColor }} /> : null}
      {edge(nav === 'none' ? header : <><NavHeader kind={nav} title={title} collapsed={collapsed} />{header}</>, true)}
      {/* Screens without a back bar (the tabs) get a translucent bar with the small title once the large one scrolls away. */}
      {nav === 'none' && title && scroll ? (
        <Material thickness="regular" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 4, height: top + 44, paddingTop: top, justifyContent: 'center', borderBottomWidth: collapsed ? HAIRLINE : 0, borderBottomColor: colors.separator, opacity: collapsed ? 1 : 0 }} pointerEvents="none">
          <CollapsedTitle title={title} visible={collapsed} />
        </Material>
      ) : null}
      {nav !== 'none' ? <EdgeSwipeBack /> : null}
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ alignItems: 'center', flexGrow: 1, justifyContent: center ? 'center' : 'flex-start', paddingBottom: inset }}
          onScroll={(e) => {
            const next = titleCollapsed(e.nativeEvent.contentOffset.y, collapsedRef.current);
            if (next !== collapsedRef.current) {
              collapsedRef.current = next;
              setCollapsed(next);
            }
          }}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps={keyboardTaps ? 'handled' : undefined}
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} /> : undefined}
        >
          {inner}
          {short ? edge(footer, false) : null}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: center ? 'center' : 'flex-start' }}>{inner}</View>
      )}
      {short && scroll ? null : edge(footer, false)}
    </SafeAreaView>
    </PrimaryScope>
    </ScreenTitleContext.Provider>
    </ScreenTransition>
  );
}
