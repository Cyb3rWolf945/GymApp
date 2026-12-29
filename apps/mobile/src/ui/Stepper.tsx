import { useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { useChunkyPress, useFeedback } from '../motion';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Text } from './Text';
import { WheelField } from './WheelField';

interface Props {
  label: string;
  value: number;
  step: number;
  min?: number;
  max?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  /** Tapping the value opens an iOS wheel to pick it (a number far from where it is); the − and + buttons stay for one-handed nudges. */
  wheel?: boolean;
}

/** A chunky − or + button. */
function StepButton({ text, name, onPress }: { text: string; name: string; onPress: () => void }) {
  const { colors, radius, minTapTarget } = useTheme();
  const press = useChunkyPress(DEPTH.button);
  const feedback = useFeedback();
  const size = Math.max(minTapTarget, 56);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={() => {
        feedback('selection');
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View style={{ width: size, height: size, marginBottom: DEPTH.button, borderRadius: radius.md, backgroundColor: colors.violetTint, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: press.translateY }], ...solidShadow(colors.violetShadow, press.shadow) }}>
        <Text variant="title" style={{ color: colors.violetText }}>{text}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Big − / + buttons around a value: one-handed, no keyboard. With `wheel`, the value opens a wheel picker. */
export function Stepper({ label, value, step, min = 0, max = 1000, format = (v) => String(v), onChange, wheel = false }: Props) {
  const { spacing, minTapTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const btn = (sign: -1 | 1, text: string, name: string) => <StepButton text={text} name={`${name} ${label}`} onPress={() => onChange(clamp(value + sign * step))} />;
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" tone="muted">{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {btn(-1, '−', 'Decrease')}
        {wheel ? (
          <Pressable testID={`stepper-value-${label}`} accessibilityRole="button" accessibilityLabel={en.common.wheel.choose(label)} accessibilityValue={{ text: format(value) }} hitSlop={8} onPress={() => setOpen(true)} style={{ minHeight: minTapTarget, justifyContent: 'center' }}>
            <Text variant="display">{format(value)}</Text>
          </Pressable>
        ) : (
          <Text variant="display" accessibilityRole="adjustable" accessibilityLabel={`${label} ${format(value)}`}>{format(value)}</Text>
        )}
        {btn(1, '+', 'Increase')}
      </View>
      {wheel ? (
        <BottomSheet visible={open} onClose={() => setOpen(false)} title={label} closeLabel={en.common.close} dialogFrom="medium" dialogMaxWidth={360}>
          <View style={{ gap: spacing.lg }}>
            <WheelField label={label} value={clamp(value)} min={min} max={max} step={step} format={format} onChange={onChange} rows={5} />
            <Button label={en.common.wheel.done} onPress={() => setOpen(false)} />
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
}
