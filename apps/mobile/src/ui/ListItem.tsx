import type { ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useFeedback, usePressSpring } from '../motion';
import { motion, useTheme } from '../theme';
import { AnimatedStrike } from './AnimatedStrike';
import { ContextMenuSheet, type MenuAction, useContextMenu } from './ContextMenu';
import { HAIRLINE } from './Separator';
import { Text } from './Text';

interface Props {
  title: string;
  subtitle?: string;
  /** Before the text: a picture or a check. */
  leading?: ReactNode;
  trailing?: ReactNode;
  /**
   * A second action for the row ("Swap meal"). It sits NEXT TO the row's press target, never inside it: a button inside a button is
   * invalid HTML on the web (and merges two controls for a screen reader). Keyboard order: the row, then this action.
   */
  trailingAction?: { label: string; onPress: () => void };
  onPress?: () => void;
  /** Makes the row a checkbox (a shopping list) instead of a plain button. */
  checked?: boolean;
  /** Actions in the long-press (right-click on the web) menu, with the row as its preview. */
  menu?: readonly MenuAction[];
}

export function ListItem({ title, subtitle, leading, trailing, trailingAction, onPress, checked, menu }: Props) {
  const ctx = useContextMenu(menu);
  const feedback = useFeedback();
  const { colors, spacing, minTapTarget } = useTheme();
  // A row springs in a touch when pressed (less than a button); with reduced motion it only dims. The press target is a
  // plain Pressable (its style function only dims it); the layout and the scale live on an inner Animated.View, because
  // core Animated cannot resolve animated values inside a style function.
  const { scale, onPressIn, onPressOut } = usePressSpring(motion.rowPressScale);
  const row = (
    <Pressable
      accessibilityRole={onPress || ctx.enabled ? (checked === undefined ? 'button' : 'checkbox') : undefined}
      accessibilityState={checked === undefined ? undefined : { checked }}
      aria-checked={checked}
      disabled={!onPress && !ctx.enabled}
      onPress={onPress}
      onLongPress={ctx.enabled ? () => { feedback('long_press'); ctx.show(); } : undefined}
      accessibilityActions={menu?.map((a) => ({ name: a.label }))}
      onAccessibilityAction={(e) => menu?.find((a) => a.label === e.nativeEvent.actionName)?.onPress()}
      {...(ctx.enabled ? ({ onContextMenu: (e: { preventDefault: () => void }) => { e.preventDefault(); ctx.show(); } } as object) : {})}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.surfaceAlt : 'transparent' })}
    >
      <Animated.View
        style={{
          minHeight: Math.max(minTapTarget, 56),
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.sm,
          // With a side action the rule under the row is drawn by the container, so it runs under both.
          borderBottomWidth: trailingAction ? 0 : HAIRLINE,
          borderBottomColor: colors.separator,
          transform: [{ scale }],
        }}
      >
        {leading}
        <View style={{ flex: 1 }}>
          {checked === undefined ? <Text variant="bodyStrong">{title}</Text> : <AnimatedStrike active={checked}><Text variant="bodyStrong">{title}</Text></AnimatedStrike>}
          {subtitle ? <Text variant="small" tone="muted">{subtitle}</Text> : null}
        </View>
        {trailing}
      </Animated.View>
    </Pressable>
  );
  const sheet = menu && ctx.enabled ? <ContextMenuSheet visible={ctx.open} onClose={ctx.hide} title={title} subtitle={subtitle} actions={menu} /> : null;
  if (!trailingAction) return <>{row}{sheet}</>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: HAIRLINE, borderBottomColor: colors.separator }}>
      <View style={{ flex: 1 }}>{row}</View>
      {sheet}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={trailingAction.label}
        onPress={trailingAction.onPress}
        style={({ pressed }) => ({ minHeight: minTapTarget, minWidth: minTapTarget, justifyContent: 'center', alignItems: 'center', paddingLeft: spacing.sm, opacity: pressed ? 0.7 : 1 })}
      >
        <Text variant="small" tone="accent">{trailingAction.label}</Text>
      </Pressable>
    </View>
  );
}
