import { Pressable, View } from 'react-native';
import { PopIn } from '../motion';
import { solidShadow, useTheme } from '../theme';
import { Icon, Text } from '../ui';

/**
 * One planned or logged set as a compact rounded card: a badge with the set number (or "W" for a warm-up), the weight
 * and reps, the exercise and the effort. A completed set is lime; the set in progress has a violet outline.
 */
export function SetRow({
  badge,
  exercise,
  main,
  effort,
  warmup,
  state = 'done',
  meta,
  onCheck,
  checkLabel,
}: {
  badge: string;
  exercise: string;
  main: string;
  effort?: string;
  warmup?: boolean;
  state?: 'done' | 'current' | 'upcoming';
  meta?: string;
  /** Tapping the check of a done set undoes the last set. */
  onCheck?: () => void;
  checkLabel?: string;
}) {
  const { colors, spacing } = useTheme();
  const done = state === 'done';
  const current = state === 'current';
  return (
    <View
      accessible
      accessibilityLabel={`${exercise}: ${main}${effort ? `, ${effort}` : ''}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: 8,
        paddingHorizontal: 10,
        minHeight: 64,
        borderRadius: 20,
        backgroundColor: done ? colors.limeTint : colors.card,
        ...(current
          ? { ...solidShadow(colors.violetShadow, 5), borderWidth: 2.5, borderColor: colors.violet }
          : done
            ? {}
            : solidShadow(colors.cardShadow, 5)),
      }}
    >
      {/* A newly logged set's badge pops in (no pop with reduced motion). */}
      <PopIn active={done}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: warmup ? colors.surfaceAlt : done ? colors.lime : current ? colors.violet : colors.violetTint,
          }}
        >
          <Text
            variant="bodyStrong"
            style={{ color: warmup ? colors.muted : done || current ? (current ? colors.onViolet : colors.onAccent) : colors.violetText }}
          >
            {badge}
          </Text>
        </View>
      </PopIn>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" style={{ fontSize: 17, fontWeight: '900' }}>{main}</Text>
        <Text variant="small" tone="muted">{meta ?? exercise}</Text>
      </View>
      {effort ? <Text variant="small" tone="accent">{effort}</Text> : null}
      {onCheck ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={checkLabel}
          onPress={onCheck}
          style={[{
            width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
            backgroundColor: done ? colors.lime : colors.card,
            borderWidth: done ? 0 : 2, borderColor: colors.divider,
          }, done ? solidShadow(colors.limeShadow, 3) : null]}
        >
          <Icon name="checkmark" size={20} color={done ? colors.onAccent : colors.muted} />
        </Pressable>
      ) : (
        <View
          aria-hidden
          style={[{
            width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
            backgroundColor: done ? colors.lime : colors.card,
            borderWidth: done ? 0 : 2, borderColor: colors.divider,
          }, done ? solidShadow(colors.limeShadow, 3) : null]}
        >
          <Icon name="checkmark" size={20} color={done ? colors.onAccent : colors.muted} />
        </View>
      )}
    </View>
  );
}
