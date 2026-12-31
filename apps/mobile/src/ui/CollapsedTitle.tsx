import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { NATIVE_DRIVER, durationFor, easing, useReducedMotion } from '../motion';
import { Text } from './Text';

/**
 * The small centred title of an iOS bar: fades in when the large title scrolls away (instant with reduced motion). The text is only
 * in the page while it shows (and while it fades out), so the large title is never on the page twice.
 */
export function CollapsedTitle({ title, visible }: { title: string; visible: boolean }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [show, setShow] = useState(visible);
  useEffect(() => {
    if (visible) setShow(true);
    if (reduced) {
      opacity.setValue(visible ? 1 : 0);
      if (!visible) setShow(false);
      return;
    }
    Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: durationFor('fast', false), easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
      if (finished && !visible) setShow(false);
    });
  }, [visible, reduced, opacity]);
  return (
    <Animated.View testID="collapsed-title" pointerEvents="none" style={{ opacity }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {show ? <Text variant="headline" numberOfLines={1} style={{ textAlign: 'center' }}>{title}</Text> : null}
    </Animated.View>
  );
}
