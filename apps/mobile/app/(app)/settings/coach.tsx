import { useState } from 'react';
import { router } from 'expo-router';
import type { CoachStyle } from '@gymapp/shared';
import { CoachPicker } from '../../../src/coach/CoachPicker';
import { useCoach } from '../../../src/coach/useCoach';
import { en } from '../../../src/copy/en';
import { Button, PageHeader, Screen, Text, useToast } from '../../../src/ui';

/** Settings → Coach: pick who coaches you. The pick saves at once, and the coach cheers. */
export default function CoachSettings() {
  const coach = useCoach();
  const toast = useToast();
  const [coachError, setCoachError] = useState(false);
  const pick = (next: CoachStyle) => {
    setCoachError(false);
    if (next === coach.style) return;
    void coach.save(next).then((ok) => (ok ? toast.show(en.coach.saved, 'success') : setCoachError(true)));
  };
  return (
    <Screen variant="reading" footer={<Button label={en.coach.pick(en.coach.mascots[coach.kind].name)} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />}>
      <PageHeader title={en.coach.pickerTitle} />
      <Text tone="muted">{en.coach.pickerBody}</Text>
      <CoachPicker style={coach.style} onPick={pick} />
      <Text variant="small" tone="muted">{en.coach.styles[coach.style].example}</Text>
      <Text variant="small" tone="muted">{en.coach.settingsBody}</Text>
      {coachError ? <Text tone="danger" accessibilityRole="alert">{en.coach.error}</Text> : null}
    </Screen>
  );
}
