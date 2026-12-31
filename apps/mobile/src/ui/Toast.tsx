import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { en } from '../copy/en';
import { NATIVE_DRIVER, easing, durationFor, toastFeedback, useFeedback, useReducedMotion } from '../motion';
import { DEPTH, type Palette, motion, solidShadow, useTheme } from '../theme';
import { Celebration } from './Celebration';
import { Mascot } from './Mascot';
import { Icon, type IconName } from './Icon';
import {
  TOAST_MS,
  type ToastItem,
  type ToastKind,
  type ToastTone,
  toastKind,
  dismissToast,
  pushToast,
  remainingAfterPause,
  swipeDismisses,
  toastLifetime,
  toastPlacement,
} from './logic';
import { Text } from './Text';

interface ToastOptions {
  /** A line under the title. */
  detail?: string;
  /** A button on the toast, like Undo. */
  action?: ToastItem['action'];
  mascot?: ToastItem['mascot'];
  icon?: IconName;
}
interface ToastApi {
  show: (message: string, tone?: ToastTone, options?: ToastOptions) => void;
}
const ToastContext = createContext<ToastApi>({ show: () => {} });
export const useToast = (): ToastApi => useContext(ToastContext);

const ICONS: Record<ToastKind, IconName> = {
  success: 'checkmark',
  record: 'trophy',
  coach: 'sparkles',
  missed: 'flame',
  offline: 'cloud-offline',
  error: 'alert-circle',
};

/** Border and shadow colour, icon tile and icon colour, per kind. */
function toastColors(c: Palette, kind: ToastKind): { edge: string; tile: string; ink: string } {
  return {
    success: { edge: c.limeShadow, tile: c.lime, ink: c.onAccent },
    record: { edge: c.sunDeep, tile: c.sun, ink: c.onAccent },
    coach: { edge: c.violetDeep, tile: c.violet, ink: c.onViolet },
    missed: { edge: c.coralDeep, tile: c.missed.tile, ink: c.missed.title },
    offline: { edge: c.skyDeep, tile: c.sky, ink: c.onAccent },
    error: { edge: c.systemRed, tile: c.systemRed, ink: c.onDanger },
  }[kind];
}

interface Clock {
  remaining: number;
  startedAt: number;
  timer: ReturnType<typeof setTimeout> | null;
  hover: boolean;
  focus: boolean;
  /** Errors: no timer at all. */
  sticky: boolean;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const clocks = useRef(new Map<number, Clock>());

  const dismiss = useCallback((id: number) => {
    const c = clocks.current.get(id);
    if (c?.timer) clearTimeout(c.timer);
    clocks.current.delete(id);
    setItems((l) => dismissToast(l, id));
  }, []);
  const start = useCallback(
    (id: number) => {
      const c = clocks.current.get(id);
      if (!c || c.timer) return;
      c.startedAt = Date.now();
      c.timer = setTimeout(() => dismiss(id), c.remaining);
    },
    [dismiss],
  );
  /** Hover or focus on a toast holds its timer; leaving both lets it run on with the time that was left. */
  const hold = useCallback(
    (id: number, kind: 'hover' | 'focus', on: boolean) => {
      const c = clocks.current.get(id);
      if (!c) return;
      c[kind] = on;
      if (c.hover || c.focus) {
        if (c.timer) {
          clearTimeout(c.timer);
          c.timer = null;
          c.remaining = remainingAfterPause(c.remaining, c.startedAt, Date.now());
        }
      } else if (!c.timer && !c.sticky) start(id);
    },
    [start],
  );
  const show = useCallback(
    (message: string, tone: ToastTone = 'info', options?: ToastOptions) => {
      const id = nextId.current++;
      setItems((l) => {
        const next = pushToast(l, {
          id,
          message,
          tone,
          detail: options?.detail,
          action: options?.action,
          mascot: options?.mascot,
          icon: options?.icon,
        });
        for (const old of l) {
          if (!next.some((t) => t.id === old.id)) {
            const c = clocks.current.get(old.id);
            if (c?.timer) clearTimeout(c.timer);
            clocks.current.delete(old.id);
          }
        }
        return next;
      });
      const life = toastLifetime(tone);
      clocks.current.set(id, {
        remaining: life ?? 0,
        startedAt: Date.now(),
        timer: null,
        hover: false,
        focus: false,
        sticky: life === null,
      });
      if (life !== null) start(id);
    },
    [start],
  );
  useEffect(() => {
    const c = clocks.current;
    return () => c.forEach((x) => x.timer && clearTimeout(x.timer));
  }, []);

  const api = useMemo(() => ({ show }), [show]);
  const insets = useSafeAreaInsets();
  const top = toastPlacement(width) === 'top';
  return (
    <ToastContext.Provider value={api}>
      {children}
      <View
        pointerEvents="box-none"
        accessibilityLiveRegion="polite"
        style={[
          { position: 'absolute', gap: spacing.sm, zIndex: 1000 },
          top
            ? { left: spacing.lg, right: spacing.lg, top: insets.top + spacing.md }
            : { right: spacing.xl, bottom: spacing.xl, width: 380, maxWidth: '100%' },
        ]}
      >
        {items.map((t) => (
          <ToastCard
            key={t.id}
            item={t}
            fromTop={top}
            onClose={() => dismiss(t.id)}
            onHold={(kind, on) => hold(t.id, kind, on)}
          />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastCard({
  item,
  fromTop,
  onClose,
  onHold,
}: {
  item: ToastItem;
  fromTop: boolean;
  onClose: () => void;
  onHold: (kind: 'hover' | 'focus', on: boolean) => void;
}) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const closing = useRef(onClose);
  closing.current = onClose;
  const hold = useRef(onHold);
  hold.current = onHold;
  // A failure or warning is felt as it appears (iOS notification haptics); none on the web or with reduced motion.
  const feedback = useFeedback();
  const feel = useRef(feedback);
  feel.current = feedback;
  useEffect(() => {
    const event = toastFeedback(item.tone);
    if (event) feel.current(event);
  }, [item.tone]);

  useEffect(() => {
    if (reduced) {
      enter.setValue(1);
      return;
    }
    const run = Animated.timing(enter, {
      toValue: 1,
      duration: durationFor('base', false),
      easing: easing('enter'),
      useNativeDriver: NATIVE_DRIVER,
    });
    run.start();
    return () => run.stop();
  }, [enter, reduced]);

  // Swipe sideways to dismiss: a touch (or a mouse drag) that moves more than it scrolls.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) =>
          Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: () => hold.current('focus', true),
        onPanResponderMove: (_e, g) => drag.setValue(g.dx),
        onPanResponderRelease: (_e, g) => {
          if (swipeDismisses(g.dx, g.vx)) closing.current();
          else {
            hold.current('focus', false);
            Animated.spring(drag, { toValue: 0, ...motion.springs.push, useNativeDriver: NATIVE_DRIVER }).start();
          }
        },
        onPanResponderTerminate: () => {
          hold.current('focus', false);
          drag.setValue(0);
        },
      }),
    [drag],
  );

  const kind = toastKind(item.tone);
  const look = toastColors(colors, kind);
  const slide = reduced ? 0 : fromTop ? -24 : 24;
  // The bar shrinks over the toast's life and waits while the pointer or focus is on it.
  const bar = useRef(new Animated.Value(1)).current;
  const [held, setHeld] = useState(false);
  const timed = kind !== 'error' && !reduced;
  useEffect(() => {
    if (!timed || held) return;
    let run: Animated.CompositeAnimation | null = null;
    bar.stopAnimation((left) => {
      run = Animated.timing(bar, { toValue: 0, duration: TOAST_MS * left, easing: Easing.linear, useNativeDriver: false });
      run.start();
    });
    return () => run?.stop();
  }, [timed, held, bar]);
  const holdAll = (what: 'hover' | 'focus', on: boolean) => {
    setHeld(on);
    onHold(what, on);
  };
  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      role={kind === 'error' ? 'alert' : 'status'}
      accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
      testID="toast"
      style={{
        // A mouse drag must dismiss the toast, not select its text (a selection ends the drag on the web).
        ...({ userSelect: 'none' } as object), // web only
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [slide, 0] }) },
          { translateX: drag },
        ],
      }}
    >
      {kind === 'record' ? <Celebration /> : null}
      <Pressable
        accessible={false}
        testID={`toast-${kind}`}
        onPress={kind === 'error' ? onClose : undefined}
        onHoverIn={() => holdAll('hover', true)}
        onHoverOut={() => holdAll('hover', false)}
        style={{
          overflow: 'hidden',
          backgroundColor: colors.card,
          borderRadius: radius.xl,
          borderWidth: 2.5,
          borderColor: look.edge,
          marginBottom: DEPTH.card,
          ...solidShadow(look.edge, DEPTH.card),
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTapTarget, padding: spacing.md }}>
          {kind === 'coach' ? (
            <Mascot kind={item.mascot ?? 'kett'} size={44} bob={false} decorative />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: look.tile, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={(item.icon as IconName | undefined) ?? ICONS[kind]} size={24} color={look.ink} />
            </View>
          )}
          <View style={{ flex: 1, gap: 1 }}>
            <Text variant="bodyStrong">{item.message}</Text>
            {item.detail ? (
              <Text variant="footnote" tone="muted">
                {item.detail}
              </Text>
            ) : null}
          </View>
          {item.action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.action.label}
              onPress={() => {
                item.action?.onPress();
                onClose();
              }}
              onFocus={() => holdAll('focus', true)}
              onBlur={() => holdAll('focus', false)}
              style={{ minHeight: minTapTarget, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.ink }}
            >
              <Text variant="bodyStrong" style={{ color: colors.card }}>
                {item.action.label}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={en.common.close}
            testID="toast-close"
            onPress={onClose}
            onFocus={() => holdAll('focus', true)}
            onBlur={() => holdAll('focus', false)}
            style={{ width: 44, height: minTapTarget, justifyContent: 'center', alignItems: 'center' }}
          >
            <Icon name="close" size={20} tone="muted" />
          </Pressable>
        </View>
        {timed ? <Animated.View style={{ height: 5, backgroundColor: look.tile, width: bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} /> : null}
      </Pressable>
    </Animated.View>
  );
}
