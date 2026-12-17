import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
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

/** Big − / + buttons around a value: one-handed, no keyboard. With `wheel`, the value opens a wheel picker. */
export function Stepper({ label, value, step, min = 0, max = 1000, format = (v) => String(v), onChange, wheel = false }: Props) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100));
  const btn = (sign: -1 | 1, text: string, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      onPress={() => onChange(clamp(value + sign * step))}
      style={({ pressed }) => ({
        width: Math.max(minTapTarget, 56),
        height: Math.max(minTapTarget, 56),
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text variant="title">{text}</Text>
    </Pressable>
  );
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
