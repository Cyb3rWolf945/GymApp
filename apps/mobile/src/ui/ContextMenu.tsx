import { useState } from 'react';
import { View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Text } from './Text';

export interface MenuAction {
  label: string;
  onPress: () => void;
  /** Red, like a destructive action in iOS ("Remove"). */
  destructive?: boolean;
}

/**
 * What a long-press (or a right-click on the web) opens on a row: a preview of the thing (its title and detail) and its actions, in a
 * sheet. Choosing an action closes the menu first, then runs it. Cancel closes it.
 */
export function useContextMenu(actions: readonly MenuAction[] | undefined) {
  const [open, setOpen] = useState(false);
  const enabled = !!actions && actions.length > 0;
  return { enabled, open, show: () => enabled && setOpen(true), hide: () => setOpen(false) };
}

export function ContextMenuSheet({ visible, onClose, title, subtitle, actions }: { visible: boolean; onClose: () => void; title: string; subtitle?: string; actions: readonly MenuAction[] }) {
  const { spacing } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel={en.common.cancel}>
      <View style={{ gap: spacing.md }}>
        <View accessibilityRole="header">
          <Text variant="heading">{title}</Text>
          {subtitle ? <Text variant="small" tone="muted">{subtitle}</Text> : null}
        </View>
        {actions.map((a) => (
          <Button
            key={a.label}
            label={a.label}
            variant={a.destructive ? 'danger' : 'secondary'}
            onPress={() => {
              onClose();
              a.onPress();
            }}
          />
        ))}
        <Button label={en.common.cancel} variant="ghost" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}
