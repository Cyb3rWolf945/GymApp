import { type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle, View } from 'react-native';
import { useChunkyPress, useFeedback } from '../motion';
import { DEPTH, mixColors, solidShadow, useTheme } from '../theme';
import { BUTTON_HIT_SLOP, BUTTON_SIZES, type ButtonSize, PRESSED_OPACITY } from './designLogic';
import { usePrimaryAction } from './primaryAction';
import { Text } from './Text';

/**
 * `primary` is lime and only for the main action of a screen (checked in development, see `primaryAction.tsx`); `secondary` white,
 * `tinted` soft violet, `teal` for food actions, `ghost` plain text, `danger` filled red. All but `ghost` are chunky: they sit on a solid shadow and sink into it.
 */
export type ButtonVariant = 'primary' | 'tinted' | 'secondary' | 'teal' | 'ghost' | 'danger';

interface Props extends Omit<PressableProps, 'children' | 'style'> {
  /** Verb-first, sentence case: "Start workout". */
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  /** `large` (default, 52), `medium` (44) or `small` (34, still a 44-point tap target). */
  size?: ButtonSize;
  /** Optional icon before the label (a Start action's play triangle, for example). */
  icon?: ReactNode;
  /** Optional outer style for screen-specific sizing (e.g. the onboarding equipment CTA). */
  style?: StyleProp<ViewStyle>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({ label, variant = 'primary', size = 'large', loading = false, disabled, icon, onPress, onPressIn, onPressOut, style, ...rest }: Props) {
  const { colors, radius } = useTheme();
  const dims = BUTTON_SIZES[size];
  const depth = variant === 'ghost' ? 0 : size === 'small' ? DEPTH.small : DEPTH.button;
  const press = useChunkyPress(depth);
  const feedback = useFeedback();
  const inactive = Boolean(disabled || loading);
  usePrimaryAction(variant === 'primary' && !inactive, label);
  const bg = { primary: colors.lime, tinted: colors.violetTint, secondary: colors.card, teal: colors.tealTint, ghost: 'transparent', danger: colors.systemRed }[variant];
  const fg = { primary: colors.onAccent, tinted: colors.violetText, secondary: colors.label, teal: colors.onTealTint, ghost: colors.tint, danger: colors.onDanger }[variant];
  const shadow = { primary: colors.limeShadow, tinted: colors.violetShadow, secondary: colors.cardShadow, teal: colors.tealShadow, ghost: 'transparent', danger: mixColors(colors.systemRed, colors.shadow.color, 0.4) }[variant];
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      hitSlop={BUTTON_HIT_SLOP}
      onPress={(e) => {
        feedback('choice');
        onPress?.(e);
      }}
      onPressIn={(e) => {
        press.onPressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.onPressOut();
        onPressOut?.(e);
      }}
      style={[
        styles.base,
        { backgroundColor: bg, minHeight: dims.minHeight, borderRadius: dims.capsule ? radius.pill : radius.md, paddingHorizontal: dims.paddingX, marginBottom: depth },
        depth > 0 && solidShadow(shadow, inactive ? depth : press.shadow),
        { opacity: inactive ? 0.5 : press.pressed ? PRESSED_OPACITY : 1, transform: [{ translateY: press.translateY }] },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          {icon ? <View aria-hidden accessible={false}>{icon}</View> : null}
          <Text variant="bodyStrong" style={{ color: fg, textAlign: 'center', fontSize: dims.fontSize, lineHeight: dims.lineHeight }}>{label}</Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } });
