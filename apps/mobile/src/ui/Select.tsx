import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { ListItem } from './ListItem';
import { Text } from './Text';

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  /** What is being chosen, spoken before the current choice ("Show ingredients for"). */
  label: string;
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  testID?: string;
}

/** A dropdown: a button showing the current choice that opens a list (a sheet on phones, a dialog on wider screens). */
export function Select({ label, options, value, onChange, testID }: Props) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" tone="muted">{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onPress={() => setOpen(true)}
        style={{ minHeight: minTapTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
      >
        <Text numberOfLines={1} style={{ flexShrink: 1 }}>{current?.label}</Text>
        <Icon name="chevron-down" size={20} tone="muted" />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label} closeLabel={en.common.close} dialogFrom="medium" tall>
        <View accessibilityRole="list">
          {options.map((o) => (
            <ListItem
              key={o.value}
              title={o.label}
              checked={o.value === value}
              trailing={o.value === value ? <Icon name="checkmark" size={22} tone="accent" /> : undefined}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </View>
  );
}
