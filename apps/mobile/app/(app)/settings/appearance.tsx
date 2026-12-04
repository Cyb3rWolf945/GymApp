import { THEME_PREFERENCES, type ThemePreference, useThemePreference } from '../../../src/theme';
import { en } from '../../../src/copy/en';
import { ChipGroup, PageHeader, Screen, Text } from '../../../src/ui';

/** Settings → Appearance: Light, Dark or follow the device. */
export default function AppearanceSettings() {
  const appearance = useThemePreference();
  return (
    <Screen variant="reading">
      <PageHeader title={en.appearance.title} />
      <Text tone="muted">{en.appearance.body}</Text>
      <ChipGroup
        options={THEME_PREFERENCES.map((v) => ({ value: v, label: en.appearance.options[v] }))}
        value={[appearance.preference]}
        onChange={(v) => v[0] && appearance.setPreference(v[0] as ThemePreference)}
      />
    </Screen>
  );
}
