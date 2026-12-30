import { View } from 'react-native';
import { type PartialAnswers, type StepId, coachMascot } from '@gymapp/shared';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Mascot, Text } from '../ui';
import { reactionFor } from './bubble';

/** The user's coach beside the question, in a speech bubble that changes its second line with the answer. */
export function CoachBubble({ step, answers, title, body }: { step: StepId; answers: PartialAnswers; title: string; body?: string }) {
  const { colors, radius, spacing } = useTheme();
  const { line, mood } = reactionFor(step, answers);
  const kind = coachMascot(answers.coachStyle);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Mascot kind={kind} mood={mood} size={84} />
      <View testID="coach-bubble" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg, borderBottomLeftRadius: spacing.xs, backgroundColor: colors.card, marginBottom: DEPTH.button, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
        <Text variant="title3" accessibilityRole="header">{title}</Text>
        {line ? (
          <Text variant="footnote" tone="accent2" accessibilityLiveRegion="polite">{line}</Text>
        ) : body ? (
          <Text variant="footnote" tone="muted">{body}</Text>
        ) : null}
      </View>
    </View>
  );
}
