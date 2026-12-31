import { View } from 'react-native';
import { type PartialAnswers, type StepId, coachMascot } from '@gymapp/shared';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Mascot, Text } from '../ui';
import { bubbleCopy } from './bubble';

/** The user's coach beside the question, in a speech bubble that changes with the answer. */
export function CoachBubble({ step, answers, title, body }: { step: StepId; answers: PartialAnswers; title: string; body?: string }) {
  const { colors, radius, spacing } = useTheme();
  const copy = bubbleCopy(step, answers, { title, body });
  const kind = coachMascot(answers.coachStyle);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Mascot kind={kind} mood={copy.mood} size={84} />
      <View testID="coach-bubble" style={{ flex: 1, padding: spacing.md, borderRadius: radius.lg, borderBottomLeftRadius: spacing.xs, backgroundColor: colors.card, marginBottom: DEPTH.button, ...solidShadow(colors.cardShadow, DEPTH.button) }}>
        <Text variant="title3" accessibilityRole="header">{copy.title}</Text>
        {copy.sub ? (
          <Text variant="footnote" tone={copy.mood === 'happy' ? 'muted' : 'accent2'} accessibilityLiveRegion="polite">{copy.sub}</Text>
        ) : null}
      </View>
    </View>
  );
}
