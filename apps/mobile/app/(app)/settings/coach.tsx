import { useState } from 'react';
import { COACH_STYLES, type CoachStyle } from '@gymapp/shared';
import { useCoachStyle } from '../../../src/coach/useCoachStyle';
import { en } from '../../../src/copy/en';
import { ChipGroup, PageHeader, Screen, Text, useToast } from '../../../src/ui';

/** Settings → Coach style: how the app talks to you. */
export default function CoachSettings() {
  const coach = useCoachStyle();
  const toast = useToast();
  const [coachError, setCoachError] = useState(false);
  return (
    <Screen variant="reading">
      <PageHeader title={en.coach.settingsTitle} />
      <Text tone="muted">{en.coach.settingsBody}</Text>
      <ChipGroup
        options={COACH_STYLES.map((v) => ({ value: v, label: en.coach.styles[v].label }))}
        value={[coach.style]}
        onChange={(v) => {
          const next = v[0] as CoachStyle | undefined;
          if (!next) return;
          setCoachError(false);
          void coach.save(next).then((ok) => (ok ? toast.show(en.coach.saved, 'success') : setCoachError(true)));
        }}
      />
      <Text variant="small" tone="muted">{en.coach.styles[coach.style].example}</Text>
      {coachError ? <Text tone="danger" accessibilityRole="alert">{en.coach.error}</Text> : null}
    </Screen>
  );
}
