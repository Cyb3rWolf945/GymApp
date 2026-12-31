import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { NATIVE_DRIVER, durationFor, easing, useReducedMotion } from '../motion';
import { useTheme } from '../theme';

/**
 * A line that draws through its children from left to right when `active` (a ticked shopping item) and undraws when it is
 * not. Reduced motion: it is there or not, at once. The line is decoration; the checkbox state says the same in words.
 */
export function AnimatedStrike({ active, children }: { active: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const draw = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) draw.setValue(active ? 1 : 0);
    else Animated.timing(draw, { toValue: active ? 1 : 0, duration: durationFor('base', false), easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }).start();
  }, [active, reduced, draw]);
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
      {children}
      <Animated.View
        testID="strike-line"
        pointerEvents="none"
        aria-hidden
        style={{ position: 'absolute', left: 0, right: 0, top: '52%', height: 2, borderRadius: 1, backgroundColor: colors.muted, opacity: draw, transform: [{ scaleX: draw }], transformOrigin: 'left center' }}
      />
    </View>
  );
}
