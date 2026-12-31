import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { DEFAULT_QUIET_END, DEFAULT_QUIET_START } from '@gymapp/shared';
import { useAuth } from '../../../src/auth/AuthProvider';
import { en } from '../../../src/copy/en';
import { fetchQuietHours, saveQuietHours } from '../../../src/notifications/api';
import { QUIET_HOUR_ITEMS, quietHoursToSave } from '../../../src/notifications/logic';
import { usePushReminders } from '../../../src/push/usePushReminders';
import { useTheme } from '../../../src/theme';
import { Button, ListRow, ListSection, PageHeader, Screen, Switch, Text, WheelPicker } from '../../../src/ui';

const t = en.home;

/** Settings → Reminders: push reminders for workouts (phones; the web build says so), then the quiet hours they respect. */
export default function ReminderSettings() {
  const push = usePushReminders();
  const { user } = useAuth();
  const { spacing } = useTheme();
  const [start, setStart] = useState(DEFAULT_QUIET_START);
  const [end, setEnd] = useState(DEFAULT_QUIET_END);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ tone: 'muted' | 'danger'; text: string } | null>(null);

  // The saved window (from this person's newest device), or the defaults.
  useEffect(() => {
    if (!push.enabled) return;
    let on = true;
    void fetchQuietHours()
      .then((q) => {
        if (!on) return;
        if (typeof q.start === 'number') setStart(q.start);
        if (typeof q.end === 'number') setEnd(q.end);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [push.enabled]);

  const save = async () => {
    const window = quietHoursToSave(start, end);
    if (!window) return setNote({ tone: 'danger', text: t.reminders.quietSame });
    if (!user) return;
    setSaving(true);
    setNote(null);
    try {
      await saveQuietHours(user.id, window);
      setNote({ tone: 'muted', text: t.reminders.quietSaved });
    } catch {
      setNote({ tone: 'danger', text: t.reminders.quietError });
    } finally {
      setSaving(false);
    }
  };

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
          {push.enabled ? (
            <ListSection grouped title={t.reminders.quietTitle} footer={t.reminders.quietFooter}>
              <View style={{ flexDirection: 'row', gap: spacing.md, padding: spacing.md }}>
                <View style={{ flex: 1, gap: spacing.xs }}>
                  <Text tone="muted">{t.reminders.quietFrom}</Text>
                  <WheelPicker label={`${t.reminders.quietTitle}: ${t.reminders.quietFrom}`} items={QUIET_HOUR_ITEMS} value={start} onChange={(v) => { setStart(v); setNote(null); }} />
                </View>
                <View style={{ flex: 1, gap: spacing.xs }}>
                  <Text tone="muted">{t.reminders.quietTo}</Text>
                  <WheelPicker label={`${t.reminders.quietTitle}: ${t.reminders.quietTo}`} items={QUIET_HOUR_ITEMS} value={end} onChange={(v) => { setEnd(v); setNote(null); }} />
                </View>
              </View>
            </ListSection>
          ) : null}
          {push.enabled ? <Button label={t.reminders.quietSave} loading={saving} onPress={() => void save()} /> : null}
          {note ? <Text tone={note.tone} accessibilityRole={note.tone === 'danger' ? 'alert' : undefined}>{note.text}</Text> : null}
        </>
      ) : null}
    </Screen>
  );
}
