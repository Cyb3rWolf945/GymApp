import { en } from '../../../src/copy/en';
import { useWeeklyAdaptSetting } from '../../../src/plan/weekly';
import { Button, PageHeader, Screen, Text } from '../../../src/ui';

const t = en.home;

/** Settings → Weekly plan update: adapt the plan after each check-in, on or off. */
export default function WeeklySettings() {
  const weekly = useWeeklyAdaptSetting();
  return (
    <Screen variant="reading">
      <PageHeader title={t.weekly.settingsTitle} />
      <Text tone="muted">{t.weekly.settingsBody}</Text>
      {weekly.enabled ? <Text variant="small" tone="accent">{t.weekly.enabledNote}</Text> : null}
      {weekly.enabled !== null ? <Button label={weekly.enabled ? t.weekly.off : t.weekly.on} variant="secondary" loading={weekly.busy} onPress={() => void weekly.toggle()} /> : null}
      {weekly.error ? <Text tone="danger" accessibilityRole="alert">{t.weekly.error}</Text> : null}
    </Screen>
  );
}
