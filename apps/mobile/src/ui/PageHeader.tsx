import { View } from 'react-native';
import { useTheme } from '../theme';
import type { IconName } from './Icon';
import { IconAction } from './IconAction';
import { useScreenTitle } from './screenTitle';
import { Text } from './Text';

export interface HeaderAction {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: boolean;
}

/** A huge bold page title, an optional subtitle and round icon buttons on the right (notifications, share, calendar). */
export function PageHeader({ title, subtitle, actions = [] }: { title: string; subtitle?: string; actions?: HeaderAction[] }) {
  const { spacing } = useTheme();
  // The screen's bar shows this title small once the large one scrolls away.
  useScreenTitle(title);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text variant="display" accessibilityRole="header" aria-level={1} style={{ fontSize: 40, lineHeight: 46 }}>{title}</Text>
        {subtitle ? <Text variant="body" tone="muted">{subtitle}</Text> : null}
      </View>
      {actions.length ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {actions.map((a) => <IconAction key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} badge={a.badge} hideLabel />)}
        </View>
      ) : null}
    </View>
  );
}
