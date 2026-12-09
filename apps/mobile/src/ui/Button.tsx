import { useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, type PressableProps, StyleSheet } from 'react-native';
import { easing, usePressSpring } from '../motion';
import { motion, useTheme } from '../theme';
import { BUTTON_HIT_SLOP, BUTTON_SIZES, type ButtonSize, PRESSED_OPACITY } from './designLogic';
import { Text } from './Text';

/** iOS button styles: `primary` filled, `tinted` (accent text on a light accent fill), `secondary` grey, `ghost` plain (tint text), `danger` filled in system red. */
export type ButtonVariant = 'primary' | 'tinted' | 'secondary' | 'ghost' | 'danger';

interface Props extends Omit<PressableProps, 'children' | 'style'> {
  /** Verb-first, sentence case: "Start workout". */
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  /** `large` (default, 52), `medium` (44) or `small` (34, still a 44-point tap target). */
  size?: ButtonSize;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({ label, variant = 'primary', size = 'large', loading = false, disabled, onPressIn, onPressOut, ...rest }: Props) {
  const { colors, radius } = useTheme();
  const dims = BUTTON_SIZES[size];
  const { scale, onPressIn: springIn, onPressOut: springOut } = usePressSpring();
  const press = useRef(new Animated.Value(0)).current; // 0 = resting, 1 = pressed in (drives the dimming)
  const inactive = disabled || loading;
  const bg = { primary: colors.accent, tinted: colors.accentSubtle, secondary: colors.surfaceAlt, ghost: 'transparent', danger: colors.systemRed }[variant];
  const fg = { primary: colors.onAccent, tinted: colors.tint, secondary: colors.label, ghost: colors.tint, danger: colors.onDanger }[variant];
  const to = (value: number) => Animated.timing(press, { toValue: value, duration: motion.duration.fast / 2, easing: easing('standard'), useNativeDriver: true }).start();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={BUTTON_HIT_SLOP}
      onPressIn={(e) => {
        to(1);
        springIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(0);
        springOut();
        onPressOut?.(e);
      }}
      style={[
        styles.base,
        { backgroundColor: bg, minHeight: dims.minHeight, borderRadius: dims.capsule ? radius.pill : radius.md, paddingHorizontal: dims.paddingX },
        // A soft halo in the brand colour under the main button (the palette leaves it empty where it would look dirty).
        variant === 'primary' && size === 'large' && !inactive && colors.accentGlow !== '' && { boxShadow: `0 6px 20px ${colors.accentGlow}` },
        {
          // Pressed: dim a little, and shrink on a spring (not with reduced motion).
          opacity: Animated.multiply(press.interpolate({ inputRange: [0, 1], outputRange: [1, PRESSED_OPACITY] }), inactive ? 0.5 : 1),
          transform: [{ scale }],
        },
      ]}
      {...rest}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text variant="bodyStrong" style={{ color: fg, textAlign: 'center', fontSize: dims.fontSize, lineHeight: dims.lineHeight }}>{label}</Text>}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } });
