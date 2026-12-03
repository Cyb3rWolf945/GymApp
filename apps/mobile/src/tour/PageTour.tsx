import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { type TourPage, clampStep, isLastStep, shouldShowTour } from '@gymapp/shared';
import { en } from '../copy/en';
import { FadeSlideIn } from '../motion';
import { useTheme } from '../theme';
import { BottomSheet, Button, Text } from '../ui';
import { useTips } from './useTips';

const c = en.tour;

/** The first time a user opens a page: 2 to 4 short steps on what they can do there. Next, Back and Skip; saved per user. */
export function PageTour({ page }: { page: TourPage }) {
  const { colors, spacing, radius } = useTheme();
  const { seen, markSeen } = useTips();
  const steps = c.pages[page];
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  // Closed for this visit once finished or skipped, whatever the save does.
  const [closed, setClosed] = useState(false);
  const open = shouldShowTour(page, seen) && !closed;
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const finish = () => {
    setClosed(true);
    void markSeen(page);
  };
  const go = (to: number) => {
    const next = clampStep(to, steps.length);
    setDirection(next >= step ? 'forward' : 'back');
    setStep(next);
  };
  const current = steps[clampStep(step, steps.length)];
  const last = isLastStep(step, steps.length);

  return (
    <BottomSheet
      visible={open}
      onClose={finish}
      title={current.title}
      closeLabel={en.common.close}
      dialogFrom="medium"
      focusKey={`${page}-${step}`}
    >
      <FadeSlideIn key={step} direction={direction}>
        <View testID="tour-step" style={{ gap: spacing.md }}>
          <Text>{current.body}</Text>
        </View>
      </FadeSlideIn>
      <View
        testID="tour-dots"
        accessible
        accessibilityLabel={c.stepOf(step + 1, steps.length)}
        style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.sm }}
      >
        {steps.map((_, i) => (
          <View
            key={i}
            style={{
              width: i === step ? 20 : 8,
              height: 8,
              borderRadius: radius.pill,
              backgroundColor: i === step ? colors.accent : colors.border,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' }}>
        {step > 0 ? (
          <Button label={c.back} variant="ghost" onPress={() => go(step - 1)} />
        ) : (
          <Button label={c.skip} variant="ghost" onPress={finish} />
        )}
        <Button label={last ? c.done : c.next} onPress={() => (last ? finish() : go(step + 1))} />
      </View>
    </BottomSheet>
  );
}
