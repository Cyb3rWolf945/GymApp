import { type ComponentRef, useRef } from 'react';
import { Pressable, TextInput, type TextInputProps, View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Icon } from './Icon';

type Props = Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (text: string) => void;
  /** The name a screen reader reads, and the placeholder when none is given. */
  accessibilityLabel: string;
};

/**
 * An iOS search field: a rounded grey fill with a magnifying glass on the left and a round clear button on the right once there is text.
 * The clear button empties the field and keeps the cursor in it.
 */
export function SearchField({ value, onChangeText, accessibilityLabel, placeholder, ...rest }: Props) {
  const { colors, radius, spacing, minTapTarget, typography } = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: Math.max(minTapTarget, 44), paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }}>
      <Icon name="search" size={18} tone="muted" />
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={accessibilityLabel}
        placeholder={placeholder ?? accessibilityLabel}
        placeholderTextColor={colors.tertiaryLabel}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        {...rest}
        style={[typography.body, { flex: 1, color: colors.label, paddingVertical: spacing.sm, outlineStyle: 'none' } as object]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel={en.common.clearText} hitSlop={8} onPress={() => { onChangeText(''); input.current?.focus(); }}>
          <Icon name="close-circle" size={20} tone="muted" />
        </Pressable>
      ) : null}
    </View>
  );
}
