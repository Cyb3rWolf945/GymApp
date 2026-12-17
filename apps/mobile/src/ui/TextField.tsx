import { useState } from 'react';
import { Platform, TextInput, type TextInputProps } from 'react-native';
import { useTheme } from '../theme';

/**
 * An iOS text field: a rounded grey fill with no outline (a tint ring while it has focus, so the keyboard cursor is always visible).
 * On iOS a single-line field shows the system clear button while editing.
 */
export function TextField({ style, onFocus, onBlur, multiline, ...rest }: TextInputProps) {
  const { colors, radius, spacing, minTapTarget, typography } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.tertiaryLabel}
      clearButtonMode={Platform.OS === 'ios' && !multiline ? 'while-editing' : 'never'}
      multiline={multiline}
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        typography.body,
        {
          minHeight: Math.max(minTapTarget, 96),
          color: colors.label,
          backgroundColor: colors.surfaceAlt,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: focused ? colors.tint : 'transparent',
          padding: spacing.md,
          textAlignVertical: 'top',
        },
        style,
      ]}
    />
  );
}
