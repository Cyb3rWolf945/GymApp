import { en } from '../../../src/copy/en';
import { usePushReminders } from '../../../src/push/usePushReminders';
import { Button, PageHeader, Screen, Text } from '../../../src/ui';

const t = en.home;

/** Settings → Reminders: push reminders for workouts (phones; the web build says so). */
export default function ReminderSettings() {
  const push = usePushReminders();
  return (
    <Screen variant="reading">
      <PageHeader title={t.reminders.title} />
      <Text tone="muted">{push.supported ? t.reminders.body : t.reminders.webNote}</Text>
      {push.supported ? (
        <>
          {push.enabled ? <Text variant="small" tone="accent">{t.reminders.enabledNote}</Text> : null}
          <Button label={push.enabled ? t.reminders.off : t.reminders.on} variant="secondary" loading={push.busy} onPress={() => void push.toggle()} />
          {push.error ? <Text tone="danger" accessibilityRole="alert">{push.error === 'denied' ? t.reminders.denied : t.reminders.error}</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}
