import { View } from 'react-native';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Mascot, Text, type MascotMood } from '../ui';
import { useCoach } from './useCoach';

/** The coach explaining a plan in their own speech bubble, the same way they ask questions in onboarding. */
export function CoachNote({ label, text, mood = 'happy', size = 72, testID }: { label: string; text: string; mood?: MascotMood; size?: number; testID?: string }) {
  const { kind } = useCoach();
  const { colors, radius, spacing } = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Mascot kind={kind} mood={mood} size={size} decorative />
      <View
        style={{
          flex: 1,
          padding: spacing.md,
          borderRadius: radius.lg,
          borderBottomLeftRadius: spacing.xs,
          backgroundColor: colors.card,
          marginBottom: DEPTH.button,
          ...solidShadow(colors.cardShadow, DEPTH.button),
        }}
      >
        <Text variant="caption" style={{ color: colors.violetText, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
        <Text variant="body" style={{ marginTop: 4 }}>{text}</Text>
      </View>
    </View>
  );
}
