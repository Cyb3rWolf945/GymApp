import { en } from '../../../src/copy/en';
import { usePushReminders } from '../../../src/push/usePushReminders';
import { ListRow, ListSection, PageHeader, Screen, Switch, Text } from '../../../src/ui';

const t = en.home;

/** Settings → Reminders: push reminders for workouts (phones; the web build says so). An iOS switch row. */
export default function ReminderSettings() {
  const push = usePushReminders();
  return (
    <Screen variant="reading">
      <PageHeader title={t.reminders.title} />
      <Text tone="muted">{push.supported ? t.reminders.body : t.reminders.webNote}</Text>
      {push.supported ? (
        <>
          <ListSection grouped footer={push.enabled ? t.reminders.enabledNote : undefined}>
            <ListRow
              icon="notifications-outline"
              iconTone="red"
              label={t.reminders.switchLabel}
              last
              trailing={<Switch label={t.reminders.switchLabel} value={!!push.enabled} disabled={push.busy} onValueChange={() => void push.toggle()} />}
            />
          </ListSection>
          {push.error ? <Text tone="danger" accessibilityRole="alert">{push.error === 'denied' ? t.reminders.denied : t.reminders.error}</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}
