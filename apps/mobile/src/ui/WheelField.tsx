import { useMemo } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { nearestWheelValue, wheelNumbers } from './designLogic';
import { Text } from './Text';
import { WheelPicker } from './WheelPicker';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** e.g. (v) => `${v} kg` */
  format?: (value: number) => string;
  onChange: (value: number) => void;
  /** Rows shown: 3 (compact, in a form) or 5 (alone in a sheet). */
  rows?: 3 | 5;
}

/** A labelled iOS wheel for a number (age, height, weight, reps…): the drop-in for the old slider. A value off the wheel's grid shows its nearest row. */
export function WheelField({ label, value, min, max, step = 1, format = String, onChange, rows = 3 }: Props) {
  const { spacing } = useTheme();
  const numbers = useMemo(() => wheelNumbers(min, max, step), [min, max, step]);
  const items = useMemo(() => numbers.map((n) => ({ value: n, label: format(n) })), [numbers, format]);
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" tone="muted">{label}</Text>
      <WheelPicker label={`${label} ${format(value)}`} items={items} value={nearestWheelValue(numbers, value)} onChange={onChange} rows={rows} />
    </View>
  );
}
