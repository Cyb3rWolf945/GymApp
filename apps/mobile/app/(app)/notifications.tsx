import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import { en } from '../../src/copy/en';
import { useCoach } from '../../src/coach/useCoach';
import {
  fetchNotifications,
  fetchQuietHours,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../src/notifications/api';
import {
  formatNotificationTime,
  formatQuietHours,
  groupNotificationsByDay,
  notificationTileColor,
  notificationVisual,
  type InboxNotification,
} from '../../src/notifications/logic';
import { DEPTH, radius, solidShadow, useTheme } from '../../src/theme';
import { Button, Icon, Mascot, Screen, Skeleton, Text, useToast } from '../../src/ui';
import { useScreenTitle } from '../../src/ui/screenTitle';

const t = en.home.notifications;
const TILE = 48;

interface RowProps {
  item: InboxNotification;
  kind: ReturnType<typeof useCoach>['kind'];
  now: Date;
  onPressAction: (item: InboxNotification) => void;
  onPressRow: (item: InboxNotification) => void;
}

function NotificationRow({ item, kind, now, onPressAction, onPressRow }: RowProps) {
  const { colors, spacing, typography } = useTheme();
  const visual = notificationVisual(item.kind);
  const unread = item.readAt === null;
  const hasAction = Boolean(item.actionLabel && item.actionRoute);
  const time = formatNotificationTime(item.createdAt, now);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `${item.title}, ${t.unread}` : item.title}
      onPress={() => onPressRow(item)}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingVertical: spacing.sm,
          paddingLeft: spacing.sm,
          paddingRight: spacing.sm,
          borderRadius: radius.lg,
          backgroundColor: colors.card,
          borderWidth: unread ? 2 : 0,
          borderColor: unread ? colors.violet : 'transparent',
        },
        solidShadow(colors.cardShadow, DEPTH.button),
      ]}
    >
      <View
        aria-hidden
        style={{
          width: TILE,
          height: TILE,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: notificationTileColor(visual.tint, colors),
        }}
      >
        <Mascot kind={kind} mood={visual.mood} size={40} decorative />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <Text
            numberOfLines={2}
            style={{
              flexShrink: 1,
              fontFamily: typography.title.fontFamily,
              fontSize: 15,
              lineHeight: 20,
              color: colors.text,
            }}
          >
            {item.title}
          </Text>
          {unread ? (
            <View
              accessible
              accessibilityLabel={t.unread}
              style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.coral }}
            />
          ) : null}
        </View>
        {item.detail ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {item.detail}
          </Text>
        ) : null}
        {time ? (
          <Text variant="caption" tone="muted">
            {time}
          </Text>
        ) : null}
      </View>
      {hasAction ? (
        <Button
          label={item.actionLabel as string}
          variant="tinted"
          size="small"
          onPress={() => onPressAction(item)}
        />
      ) : null}
    </Pressable>
  );
}

/** Settings for the inbox: what the coach said, newest first, one action per item. */
export default function Notifications() {
  useScreenTitle(t.title);
  const router = useRouter();
  const { colors, spacing, typography } = useTheme();
  const { kind } = useCoach();
  const toast = useToast();

  const [items, setItems] = useState<InboxNotification[]>([]);
  const [quiet, setQuiet] = useState<{ start: number | null; end: number | null }>({ start: null, end: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    setNow(new Date());
    try {
      const [rows, q] = await Promise.all([fetchNotifications(), fetchQuietHours().catch(() => ({ start: null, end: null }))]);
      setItems(rows);
      setQuiet(q);
    } catch {
      // A failed fetch leaves the last good list in place; pull-to-refresh retries.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unreadCount = useMemo(() => items.filter((i) => i.readAt === null).length, [items]);
  const groups = useMemo(() => groupNotificationsByDay(items, now), [items, now]);

  const markAll = useCallback(async () => {
    if (busy || unreadCount === 0) return;
    setBusy(true);
    const stamp = new Date().toISOString();
    const previous = items;
    setItems((list) => list.map((i) => (i.readAt === null ? { ...i, readAt: stamp } : i)));
    try {
      await markAllNotificationsRead();
      toast.show(t.empty, 'success');
    } catch {
      setItems(previous);
      toast.show(t.markAllError, 'error');
    } finally {
      setBusy(false);
    }
  }, [busy, items, toast, unreadCount]);

  const markOne = useCallback(async (item: InboxNotification) => {
    if (item.readAt !== null) return;
    setItems((list) => list.map((i) => (i.id === item.id ? { ...i, readAt: new Date().toISOString() } : i)));
    try {
      await markNotificationRead(item.id);
    } catch {
      setItems((list) => list.map((i) => (i.id === item.id ? item : i)));
      toast.show(t.markReadError, 'error');
    }
  }, [toast]);

  const go = useCallback(
    (item: InboxNotification) => {
      void markOne(item);
      if (item.actionRoute) router.push(item.actionRoute as Href);
    },
    [markOne, router],
  );

  const groupTitle = (key: 'today' | 'earlier') => (key === 'today' ? t.today : t.earlier);
  const quietWindow = formatQuietHours(quiet.start, quiet.end);
  const headline = t.quietNote(quietWindow);

  return (
    <Screen variant="reading" onRefresh={load}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.sm }}>
        <Text variant="display" accessibilityRole="header" aria-level={1} style={{ flex: 1 }}>
          {t.title}
        </Text>
        {unreadCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.markAllRead}
            disabled={busy}
            onPress={() => void markAll()}
            style={[
              {
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: spacing.md,
                borderRadius: radius.sm,
                backgroundColor: colors.card,
                opacity: busy ? 0.6 : 1,
              },
              solidShadow(colors.cardShadow, DEPTH.small),
            ]}
          >
            <Text variant="bodyStrong" tone="accent">
              {t.markAllRead}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {loading && items.length === 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={72} radius={radius.lg} />
          <Skeleton height={72} radius={radius.lg} />
          <Skeleton height={72} radius={radius.lg} />
        </View>
      ) : items.length === 0 ? (
        <View style={{ alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm }}>
          <Mascot kind={kind} mood="sleep" size={120} decorative />
          <Text variant="heading" tone="muted" accessibilityRole="text">
            {t.empty}
          </Text>
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {groups.map((group) => (
            <View key={group.key} style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
              <Text
                variant="caption"
                tone="muted"
                style={{ textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: typography.bodyStrong.fontFamily }}
              >
                {groupTitle(group.key)}
              </Text>
              {group.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  kind={kind}
                  now={now}
                  onPressRow={(i) => void markOne(i)}
                  onPressAction={go}
                />
              ))}
            </View>
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={headline}
        onPress={() => router.push('/settings/reminders' as Href)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: colors.violetTint,
        }}
      >
        <Icon name="notifications-outline" size={20} color={colors.violetText} />
        <Text variant="small" style={{ flex: 1, color: colors.violetText }}>
          {headline}
        </Text>
        <Text variant="bodyStrong" style={{ color: colors.violetText }}>
          {t.change}
        </Text>
      </Pressable>
    </Screen>
  );
}
