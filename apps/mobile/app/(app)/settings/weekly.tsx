import { en } from '../../../src/copy/en';
import { useWeeklyAdaptSetting } from '../../../src/plan/weekly';
import { ListRow, ListSection, PageHeader, Screen, Switch, Text } from '../../../src/ui';

const t = en.home;

/** Settings → Weekly plan update: adapt the plan after each check-in, on or off (an iOS switch row). */
export default function WeeklySettings() {
  const weekly = useWeeklyAdaptSetting();
  return (
    <Screen variant="reading">
      <PageHeader title={t.weekly.settingsTitle} />
      <Text tone="muted">{t.weekly.settingsBody}</Text>
      {weekly.enabled !== null ? (
        <ListSection grouped footer={weekly.enabled ? t.weekly.enabledNote : undefined}>
          <ListRow
            icon="sync-outline"
            iconTone="green"
            label={t.weekly.switchLabel}
            last
            trailing={<Switch label={t.weekly.switchLabel} value={weekly.enabled} disabled={weekly.busy} onValueChange={() => void weekly.toggle()} />}
          />
        </ListSection>
      ) : null}
      {weekly.error ? <Text tone="danger" accessibilityRole="alert">{t.weekly.error}</Text> : null}
    </Screen>
  );
}
