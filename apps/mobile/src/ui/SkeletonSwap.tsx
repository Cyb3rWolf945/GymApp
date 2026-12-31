import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { NATIVE_DRIVER, durationFor, easing, useReducedMotion } from '../motion';

interface Props {
  /** When true, render `skeleton`; when false, cross-fade to `children`. */
  loading: boolean;
  /** What shows while loading (e.g. `<ScreenSkeleton />`). */
  skeleton: ReactNode;
  children: ReactNode;
}

/**
 * Cross-fades a skeleton into the real content (about 200 ms) once loading finishes, instead of a hard swap. The
 * skeleton stays mounted underneath for the fade so the screen never drops to blank. Reduced motion: instant swap.
 */
export function SkeletonSwap({ loading, skeleton, children }: Props) {
  const reduced = useReducedMotion();
  const [renderChildren, setRenderChildren] = useState(!loading);
  const contentOpacity = useRef(new Animated.Value(loading || reduced ? 0 : 1)).current;

  useEffect(() => {
    if (loading) {
      setRenderChildren(false);
      return;
    }
    setRenderChildren(true);
    if (reduced) {
      contentOpacity.setValue(1);
      return;
    }
    contentOpacity.setValue(0);
    const run = Animated.timing(contentOpacity, { toValue: 1, duration: durationFor('fast', false), easing: easing('enter'), useNativeDriver: NATIVE_DRIVER });
    run.start();
    return () => run.stop();
  }, [loading, reduced, contentOpacity]);

  return (
    <View style={styles.container}>
      {loading ? <View style={styles.abs}>{skeleton}</View> : null}
      {renderChildren ? (
        <Animated.View style={[styles.abs, { opacity: reduced ? 1 : contentOpacity }]}>{children}</Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative' },
  abs: { width: '100%' },
});
