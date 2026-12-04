import { useState } from 'react';
import { View } from 'react-native';
import { BAR_RANGE, PLATE_CHOICES } from '@gymapp/shared';
import { en } from '../../../src/copy/en';
import { useTheme } from '../../../src/theme';
import { usePlateConfig } from '../../../src/workout/plateSettings';
import { Button, ChipGroup, PageHeader, Screen, Text, TextField, useToast } from '../../../src/ui';

/** Settings → Bar and plates: what the warm-up and plate calculator use. */
export default function PlateSettings() {
  const { spacing } = useTheme();
  const toast = useToast();
  const plates = usePlateConfig();
  const [barText, setBarText] = useState<string | null>(null);
  const [pickedPlates, setPickedPlates] = useState<string[] | null>(null);
  const [plateError, setPlateError] = useState<string | null>(null);
  return (
    <Screen variant="reading">
      <PageHeader title={en.plateSettings.title} />
      <Text tone="muted">{en.plateSettings.body}</Text>
      <Text variant="bodyStrong">{en.plateSettings.bar(plates.config.unit)}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <TextField
          value={barText ?? String(plates.config.bar)}
          onChangeText={setBarText}
          keyboardType="decimal-pad"
          accessibilityLabel={en.plateSettings.bar(plates.config.unit)}
          style={{ width: 96, minHeight: 44, textAlign: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}
        />
        <Text variant="bodyStrong">{plates.config.unit}</Text>
      </View>
      <Text variant="bodyStrong">{en.plateSettings.plates(plates.config.unit)}</Text>
      <ChipGroup
        multiple
        options={PLATE_CHOICES[plates.config.unit].map((p) => ({ value: String(p), label: String(p) }))}
        value={pickedPlates ?? plates.config.plates.map(String)}
        onChange={setPickedPlates}
      />
      {plateError ? <Text tone="danger" accessibilityRole="alert">{plateError}</Text> : null}
      <Button
        label={en.common.save}
        variant="secondary"
        onPress={() => {
          const unit = plates.config.unit;
          const bar = Number((barText ?? String(plates.config.bar)).replace(',', '.'));
          const picked = (pickedPlates ?? plates.config.plates.map(String)).map(Number);
          const r = BAR_RANGE[unit];
          if (!(bar >= r.min && bar <= r.max)) return setPlateError(en.plateSettings.barError(r.min, r.max, unit));
          if (picked.length === 0) return setPlateError(en.plateSettings.platesError);
          setPlateError(null);
          void plates.save({ unit, bar, plates: picked.sort((a, b) => b - a) }).then(() => {
            setBarText(null);
            setPickedPlates(null);
            toast.show(en.plateSettings.saved, 'success');
          });
        }}
      />
    </Screen>
  );
}
