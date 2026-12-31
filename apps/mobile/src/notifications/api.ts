// Supabase access for the notification inbox. RLS scopes every query to auth.uid().
import { type NotificationKind } from '@gymapp/shared';
import { supabase } from '../supabase';
import type { InboxNotification } from './logic';

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  detail: string;
  action_label: string | null;
  action_route: string | null;
  read_at: string | null;
  created_at: string;
}

function toInbox(row: NotificationRow): InboxNotification {
  return {
    id: row.id,
    kind: (row.kind as NotificationKind) ?? 'workout',
    title: row.title,
    detail: row.detail,
    actionLabel: row.action_label,
    actionRoute: row.action_route,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

/** Latest notifications for the signed-in user, newest first. */
export async function fetchNotifications(limit = 60): Promise<InboxNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id,kind,title,detail,action_label,action_route,read_at,created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return ((data ?? []) as NotificationRow[]).map(toInbox);
}

/** True when the user has at least one unread notification (drives the Today bell dot). */
export async function hasUnreadNotifications(): Promise<boolean> {
  const { data, error, count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .is('read_at', null);
  if (error) throw error;
  return (count ?? (data?.length ?? 0)) > 0;
}

/** Marks a single notification read; no-op if it already was. */
export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id).is('read_at', null);
  if (error) throw error;
}

/** Marks every unread notification read. */
export async function markAllNotificationsRead(): Promise<void> {
  const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  if (error) throw error;
}

/** Quiet-hours window stored on the user's newest push token, or nulls when absent. */
export async function fetchQuietHours(): Promise<{ start: number | null; end: number | null }> {
  const { data, error } = await supabase
    .from('push_tokens')
    .select('quiet_start,quiet_end')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const row = data as { quiet_start?: number | null; quiet_end?: number | null } | null;
  return { start: row?.quiet_start ?? null, end: row?.quiet_end ?? null };
}

/** Quiet hours apply to every device of the signed-in person (RLS limits the update to their own push tokens). */
export async function saveQuietHours(userId: string, window: { quiet_start: number; quiet_end: number }): Promise<void> {
  const { error } = await supabase.from('push_tokens').update(window).eq('user_id', userId);
  if (error) throw error;
}

