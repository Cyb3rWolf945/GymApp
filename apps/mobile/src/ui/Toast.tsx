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
import { Animated, PanResponder, Pressable, View, useWindowDimensions } from 'react-native';
import { en } from '../copy/en';
import { easing, durationFor, toastFeedback, useFeedback, useReducedMotion } from '../motion';
import { motion, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import {
  type ToastItem,
  type ToastTone,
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
}
interface ToastApi {
  show: (message: string, tone?: ToastTone, options?: ToastOptions) => void;
}
const ToastContext = createContext<ToastApi>({ show: () => {} });
export const useToast = (): ToastApi => useContext(ToastContext);

const ICONS: Record<ToastTone, IconName> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  info: 'information-circle',
  warning: 'warning',
};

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
            ? { left: spacing.lg, right: spacing.lg, top: spacing.xl }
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
      useNativeDriver: true,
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
            Animated.spring(drag, { toValue: 0, ...motion.springs.push, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => {
          hold.current('focus', false);
          drag.setValue(0);
        },
      }),
    [drag],
  );

  const tone = item.tone;
  const accent = {
    info: colors.info,
    success: colors.success,
    error: colors.danger,
    warning: colors.warning,
  }[tone];
  const slide = reduced ? 0 : fromTop ? -16 : 16;
  return (
    <Animated.View
      {...pan.panHandlers}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      role={tone === 'error' ? 'alert' : 'status'}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      testID="toast"
      style={{
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [slide, 0] }) },
          { translateX: drag },
        ],
      }}
    >
      <Pressable
        accessible={false}
        onHoverIn={() => onHold('hover', true)}
        onHoverOut={() => onHold('hover', false)}
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: spacing.md,
          minHeight: minTapTarget,
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: colors.border,
          borderLeftWidth: 4,
          borderLeftColor: accent,
          paddingLeft: spacing.md,
          paddingVertical: spacing.sm,
        }}
      >
        <View style={{ paddingTop: spacing.xs }}>
          <Icon name={ICONS[tone]} size={22} color={accent} />
        </View>
        <View style={{ flex: 1, gap: 2, paddingVertical: spacing.xs }}>
          <Text variant="bodyStrong">{item.message}</Text>
          {item.detail ? (
            <Text variant="small" tone="muted">
              {item.detail}
            </Text>
          ) : null}
          {item.action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.action.label}
              onPress={() => {
                item.action?.onPress();
                onClose();
              }}
              onFocus={() => onHold('focus', true)}
              onBlur={() => onHold('focus', false)}
              style={{
                alignSelf: 'flex-start',
                minHeight: minTapTarget,
                justifyContent: 'center',
                paddingRight: spacing.md,
              }}
            >
              <Text variant="bodyStrong" tone="accent">
                {item.action.label}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={en.common.close}
          testID="toast-close"
          onPress={onClose}
          onFocus={() => onHold('focus', true)}
          onBlur={() => onHold('focus', false)}
          style={{
            width: minTapTarget,
            height: minTapTarget,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Icon name="close" size={20} tone="muted" />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}
