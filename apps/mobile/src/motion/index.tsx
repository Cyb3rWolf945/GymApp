import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Platform, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, usePathname } from 'expo-router';
import { useNavDirection } from '../nav/navTrail';
import { type MotionEasing, motion } from '../theme/tokens';
import { type FeedbackEvent, type StepDirection, chunkyPress, countUpValue, createCelebrationLedger, createVisitTracker, durationFor, hapticFor, pressScale, revealDelay, revealsIn, slideOffset } from './logic';
import { transitionFor, transitionOffset } from './navigation';
import { readToggles } from '../settings/toggles';
import { useReducedMotion } from './useReducedMotion';

/** Native animations are not supported on react-native-web; use the JS driver there. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

export { useReducedMotion } from './useReducedMotion';
export * from './logic';
export * from './navigation';

/** A motion token easing as an Animated easing function. */
export const easing = (name: MotionEasing) => {
  const [a, b, c, d] = motion.easing[name];
  return Easing.bezier(a, b, c, d);
};

interface FadeSlideInProps {
  children: ReactNode;
  /** `forward` / `back`: slide in from the right / left (a step). `up`: rise a little (a card). `none`: only fade. */
  direction?: StepDirection | 'up';
  /** Wait before starting (ms), for staggered entrances. */
  delay?: number;
  style?: StyleProp<ViewStyle>;
}

/** Fades (and slides) its children in once, when it appears. Reduced motion: no animation, it is simply there. */
export function FadeSlideIn({ children, direction = 'none', delay = 0, style }: FadeSlideInProps) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const run = Animated.timing(progress, {
      toValue: 1,
      duration: durationFor('base', false),
      delay,
      easing: easing('enter'),
      useNativeDriver: NATIVE_DRIVER,
    });
    run.start();
    return () => run.stop();
    // Once, when it appears.
  }, []);
  const horizontal = direction === 'up' ? 0 : slideOffset(direction, reduced);
  const vertical = direction === 'up' && !reduced ? 16 : 0;
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [horizontal, 0] });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [vertical, 0] });
  return <Animated.View style={[{ opacity: progress, transform: [{ translateX }, { translateY }] }, style]}>{children}</Animated.View>;
}

/** A gentle left-right shake for "not yet". Reduced motion: nothing moves (the caller still shows the message). */
export function useShake() {
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(0)).current;
  const run = useCallback(() => {
    if (reduced) return;
    const d = 50;
    Animated.sequence([-8, 8, -5, 5, 0].map((to) => Animated.timing(x, { toValue: to, duration: d, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }))).start();
  }, [reduced, x]);
  return { style: { transform: [{ translateX: x }] }, run };
}

/** A short pulse that confirms a choice, then calls `then`. Reduced motion: calls `then` straight away. */
export function useConfirmPulse() {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const run = useCallback(
    (then: () => void) => {
      if (reduced) return then();
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.02, duration: 60, easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(scale, { toValue: 1, duration: 60, easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }),
      ]).start(() => then());
    },
    [reduced, scale],
  );
  return { style: { transform: [{ scale }] }, run };
}

/**
 * Cross-fades a screen in each time it comes into focus (switching tabs). Works the same on the web and on phones, so
 * it does not rely on the navigator's own animation. Reduced motion: no fade, the screen is simply there.
 */
/**
 * A screen arriving: on the web it fades in and slides a little (from the right for a push, up for a detail sheet) each
 * time it comes into focus, so every page change moves, push and pop alike. On phones the navigator already slides, so
 * this does nothing there. Reduced motion: a short fade. Tabs have `FocusFade`; screens with their own entrance are skipped.
 */
export function ScreenTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const kind = transitionFor(usePathname());
  const direction = useNavDirection();
  // Like `FocusFade`: with reduced motion the screen is simply there (no animation timer runs, so nothing waits on a clock).
  const active = Platform.OS === 'web' && !reduced && (kind === 'push' || kind === 'sheet');
  const progress = useRef(new Animated.Value(active ? 0 : 1)).current;
  useFocusEffect(
    useCallback(() => {
      if (!active) {
        progress.setValue(1);
        return;
      }
      progress.setValue(0);
      // A screen settles with the iOS-like push spring (a slight overshoot-free settle) rather than a timed curve.
      const run = Animated.spring(progress, { toValue: 1, ...motion.springs.push, overshootClamping: true, useNativeDriver: NATIVE_DRIVER });
      run.start();
      return () => run.stop();
    }, [active, progress]),
  );
  if (!active) return <>{children}</>;
  const { x, y } = transitionOffset(kind, false, direction);
  return (
    <Animated.View
      testID="screen-transition"
      style={{
        flex: 1,
        opacity: progress,
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

export function FocusFade({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  useFocusEffect(
    useCallback(() => {
      if (reduced) {
        opacity.setValue(1);
        return;
      }
      opacity.setValue(0);
      const run = Animated.timing(opacity, { toValue: 1, duration: durationFor('base', false), easing: easing('enter'), useNativeDriver: NATIVE_DRIVER });
      run.start();
      return () => run.stop();
    }, [reduced, opacity]),
  );
  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}

/** A light tap on a phone when something is chosen. Never on the web, never with reduced motion. */
export function useHaptics() {
  const fire = useFeedback();
  return useCallback(() => fire('choice'), [fire]);
}

/**
 * The tap that goes with a moment (a choice, a set logged, a personal record, the plan being ready). A no-op on the
 * web and with reduced motion.
 */
export function useFeedback() {
  const reduced = useReducedMotion();
  return useCallback(
    (event: FeedbackEvent) => {
      if (!readToggles().haptics) return;
      const h = hapticFor(event, Platform.OS, reduced);
      if (!h) return;
      const NOTE = { success: Haptics.NotificationFeedbackType.Success, warning: Haptics.NotificationFeedbackType.Warning, error: Haptics.NotificationFeedbackType.Error };
      const run =
        h.kind === 'notification'
          ? Haptics.notificationAsync(NOTE[h.type])
          : h.kind === 'selection'
            ? Haptics.selectionAsync()
            : Haptics.impactAsync(h.weight === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
      void run.catch(() => undefined);
    },
    [reduced],
  );
}

/**
 * A press state that springs: the thing shrinks a little while pressed and springs back (a quick settle, not a timed
 * ease). With reduced motion it does not move at all. Returns the animated scale and the two press handlers.
 */
export function usePressSpring(scaleTo: number = motion.pressScale) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const to = useCallback(
    (value: number) => {
      if (reduced) return;
      Animated.spring(scale, { toValue: value, stiffness: motion.spring.stiffness, damping: motion.spring.damping, mass: motion.spring.mass, useNativeDriver: NATIVE_DRIVER }).start();
    },
    [reduced, scale],
  );
  const onPressIn = useCallback(() => to(pressScale(reduced, scaleTo)), [to, reduced, scaleTo]);
  const onPressOut = useCallback(() => to(1), [to]);
  return { scale, onPressIn, onPressOut };
}

/** A number that counts up to `to` when it appears (about 0.7 s). Reduced motion: shows the final number at once. */
export function useCountUp(to: number): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) return setValue(to);
    const progress = new Animated.Value(0);
    const id = progress.addListener(({ value: p }) => setValue(countUpValue(to, p)));
    const run = Animated.timing(progress, { toValue: 1, duration: motion.duration.slow * 1.75, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => finished && setValue(to));
    return () => {
      run.stop();
      progress.removeListener(id);
    };
  }, [to, reduced]);
  return value;
}

// ---- E-63: motion across the app

const visits = createVisitTracker();
const celebrations = createCelebrationLedger();

/**
 * True on the first visit to this screen in the session (decided once, when the screen mounts), false afterwards.
 * Pass it to `Reveal`: content staggers in on the first visit only; later visits use just the quick cross-fade.
 */
export function useFirstVisit(screen: string): boolean {
  const [first] = useState(() => visits.isFirst(screen));
  useEffect(() => {
    visits.mark(screen);
  }, [screen]);
  return first;
}

/**
 * One item of a screen's entrance: it rises and fades in, a little after the one before it. Only the first 8 items, only on
 * the first visit, never with reduced motion: otherwise it is just its children (no wrapper, so layouts do not change).
 */
export function Reveal({ first, index = 0, style, children }: { first: boolean; index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduced = useReducedMotion();
  if (!revealsIn(index, first, reduced)) return style ? <Animated.View style={style}>{children}</Animated.View> : <>{children}</>;
  return (
    <FadeSlideIn direction="up" delay={revealDelay(index, first, reduced)} style={style}>
      {children}
    </FadeSlideIn>
  );
}

/**
 * Progress 0 to 1 over `ms`, restarting whenever `runKey` changes (new data). Reduced motion: 1 at once, so the final state
 * shows immediately. Not on the native driver: it drives SVG props, which JS has to set.
 */
export function useRunProgress(runKey: string | number, ms: number): number {
  const reduced = useReducedMotion();
  const [t, setT] = useState(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      setT(1);
      return;
    }
    setT(0);
    const v = new Animated.Value(0);
    const id = v.addListener(({ value }) => setT(value));
    const run = Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => finished && setT(1));
    return () => {
      run.stop();
      v.removeListener(id);
    };
  }, [runKey, ms, reduced]);
  return t;
}

/** A one-time celebration: true the first time `id` is seen in the session (a new PR), never again on re-render or re-visit. */
export function useCelebrateOnce(id: string): boolean {
  const [now] = useState(() => celebrations.once(id));
  return now;
}

/** Pops in (scales up with a spring) when `active`; otherwise it is just there. Reduced motion: no pop. */
export function PopIn({ active, children, style }: { active: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const play = active && !reduced;
  const scale = useRef(new Animated.Value(play ? 0.85 : 1)).current;
  useEffect(() => {
    if (!play) return;
    const run = Animated.spring(scale, { toValue: 1, stiffness: 260, damping: 12, mass: 1, useNativeDriver: NATIVE_DRIVER });
    run.start();
    return () => run.stop();
  }, [play, scale]);
  return <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>;
}

/**
 * Call just before a list changes (a row added or removed): the rows around it glide with a spring instead of jumping. A no-op on the
 * web and with reduced motion (the change is then instant).
 */
export function animateListChange(reduced: boolean) {
  if (reduced || Platform.OS === 'web') return;
  LayoutAnimation.configureNext({
    duration: motion.listLayout.duration,
    create: { type: 'easeInEaseOut', property: 'opacity' },
    update: { type: 'spring', springDamping: motion.listLayout.springDamping },
    delete: { type: 'easeInEaseOut', property: 'opacity' },
  });
}

/**
 * The chunky press (docs/DESIGN.md §2): in 80 ms the element moves down by its shadow height while the shadow goes to 0.
 * `translateY` is the animated offset, `shadow` the height to draw now. With reduced motion neither changes.
 */
export function useChunkyPress(depth: number) {
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  const [pressed, setPressed] = useState(false);
  const to = useCallback(
    (down: boolean) => {
      setPressed(down);
      const { offset } = chunkyPress(down, reduced, depth);
      if (reduced) y.setValue(offset);
      else Animated.timing(y, { toValue: offset, duration: motion.press, easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }).start();
    },
    [reduced, depth, y],
  );
  const onPressIn = useCallback(() => to(true), [to]);
  const onPressOut = useCallback(() => to(false), [to]);
  return { translateY: y, pressed, shadow: chunkyPress(pressed, reduced, depth).shadow, onPressIn, onPressOut };
}
