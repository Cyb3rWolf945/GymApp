import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, type LayoutChangeEvent } from 'react-native';
import { useFeedback, useReducedMotion } from '../motion';
import { motion, useTheme } from '../theme';
import { segmentHighlight, segmentIndex, segmentStep } from './designLogic';
import { Text } from './Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
}

/**
 * An iOS segmented control: a rounded grey track with a raised thumb that slides to the chosen option (a white thumb in light, a lifted grey
 * one in dark), the chosen label in the strong text colour; with reduced motion the thumb jumps.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, label }: { options: readonly Segment<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const { colors, radius, spacing, minTapTarget, scheme, elevation } = useTheme();
  const reduced = useReducedMotion();
  const feedback = useFeedback();
  const change = (v: T) => {
    if (v !== value) feedback('selection');
    onChange(v);
  };
  const thumb = scheme === 'dark' ? colors.border : colors.secondaryGroupedBackground;
  const [width, setWidth] = useState(0);
  const index = segmentIndex(options.map((o) => o.value), value);
  const { left, width: share } = segmentHighlight(options.length, index);
  const x = useRef(new Animated.Value(left * width)).current;
  useEffect(() => {
    const to = left * width;
    if (reduced) x.setValue(to);
    else Animated.spring(x, { toValue: to, ...motion.springs.selection, useNativeDriver: true }).start();
  }, [left, width, reduced, x]);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width - 8);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} onLayout={onLayout} style={{ flexDirection: 'row', padding: 4, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
      {width > 0 ? <Animated.View style={[{ position: 'absolute', top: 4, bottom: 4, left: 4, width: width * share, borderRadius: radius.sm - 2, backgroundColor: thumb, transform: [{ translateX: x }] }, elevation.low]} /> : null}
      {options.map((o, i) => {
        const selected = i === index;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: selected }}
            aria-checked={selected}
            onPress={() => change(o.value)}
            // @ts-expect-error web-only keyboard handling: arrows move the choice, like a native radio group
            onKeyDown={(e: { key: string; preventDefault: () => void }) => {
              const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
              if (!dir) return;
              e.preventDefault();
              change(options[segmentStep(options.length, index, dir)].value);
            }}
            style={{ flex: 1, minHeight: minTapTarget - 8, paddingHorizontal: spacing.sm, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text variant="bodyStrong" numberOfLines={1} style={{ color: selected ? colors.label : colors.secondaryLabel }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
