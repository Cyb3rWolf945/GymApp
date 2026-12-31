import { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { NATIVE_DRIVER, durationFor, easing, useChunkyPress, useHaptics, useReducedMotion } from '../motion';
import { DEPTH, motion, solidShadow, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface CardProps {
  label: string;
  icon: IconName;
  selected?: boolean;
  onPress?: () => void;
}

/** A large, playful choice: an icon tile and a label. Same semantics as a Chip (a checkbox named by its label). */
export function ChoiceCard({ label, icon, selected = false, onPress }: CardProps) {
  const { colors, radius, spacing } = useTheme();
  const reduced = useReducedMotion();
  const haptic = useHaptics();
  const press = useChunkyPress(DEPTH.card);
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (selected && !reduced) {
      Animated.sequence([
        Animated.timing(pop, { toValue: motion.popScale, duration: durationFor('fast', false) / 2, easing: easing('enter'), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(pop, { toValue: 1, duration: durationFor('fast', false), easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }),
      ]).start();
    }
  }, [selected, reduced, pop]);
  return (
    <Animated.View style={{ transform: [{ scale: pop }] }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: selected }}
        aria-checked={selected}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        onPress={() => {
          if (!selected) haptic();
          onPress?.();
        }}
      >
        <Animated.View
          style={[
            {
              transform: [{ translateY: press.translateY }],
              marginBottom: DEPTH.card,
              minHeight: 72,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderRadius: radius.lg,
              backgroundColor: selected ? colors.violetTint : colors.card,
            },
            solidShadow(selected ? colors.violet : colors.cardShadow, press.shadow),
          ]}
        >
          <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: selected ? colors.violet : colors.violetTint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={26} color={selected ? colors.onViolet : colors.violetText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{label}</Text>
          </View>
          {selected ? <Icon name="checkmark-circle" size={24} tone="accent" /> : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

interface GroupProps<T extends string> {
  options: readonly { value: T; label: string }[];
  icons: Record<T, IconName>;
  value: readonly T[];
  onChange: (next: T[]) => void;
}

/** Single choice, stacked cards. */
export function ChoiceCardGroup<T extends string>({ options, icons, value, onChange }: GroupProps<T>) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      {options.map((o) => (
        <ChoiceCard key={o.value} label={o.label} icon={icons[o.value]} selected={value.includes(o.value)} onPress={() => onChange(value.includes(o.value) ? [] : [o.value])} />
      ))}
    </View>
  );
}
