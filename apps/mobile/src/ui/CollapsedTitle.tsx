import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { durationFor, easing, useReducedMotion } from '../motion';
import { Text } from './Text';

/** The small centred title of an iOS bar: fades in when the large title scrolls away (instant with reduced motion). */
export function CollapsedTitle({ title, visible }: { title: string; visible: boolean }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) opacity.setValue(visible ? 1 : 0);
    else Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: durationFor('fast', false), easing: easing('standard'), useNativeDriver: true }).start();
  }, [visible, reduced, opacity]);
  return (
    <Animated.View testID="collapsed-title" pointerEvents="none" style={{ opacity }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Text variant="headline" numberOfLines={1} style={{ textAlign: 'center' }}>{title}</Text>
    </Animated.View>
  );
}
