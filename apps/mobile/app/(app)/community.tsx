import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { FEED_TABS, winsOf, type SetRecord } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { useCoach } from '../../src/coach/useCoach';
import { deletePost, fetchFeed, type FeedPost, type FeedTab, PAGE, type Reaction, reportPost, setReaction } from '../../src/community/api';
import { PostCard } from '../../src/community/PostCard';
import { ShareSheet } from '../../src/community/ShareSheet';
import { en } from '../../src/copy/en';
import { fetchFinishedSessions, fetchSets } from '../../src/progress/api';
import { useTheme } from '../../src/theme';
import { useWorkout } from '../../src/workout/WorkoutProvider';
import { Button, Card, Chip, EmptyState, Mascot, PageHeader, Screen, ScreenSkeleton, Text, useToast } from '../../src/ui';
import { TOAST_MS } from '../../src/ui/logic';

const c = en.community;

export default function Community() {
  const { colors, radius, spacing } = useTheme();
  const { user } = useAuth();
  const toast = useToast();
  const coach = useCoach();
  const { active } = useWorkout();
  const params = useLocalSearchParams<{ share?: string }>();
  const [tab, setTab] = useState<FeedTab>('like_you');
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [sharing, setSharing] = useState(params.share === '1');
  const [history, setHistory] = useState<{ sets: SetRecord[]; finished: string[] }>({ sets: [], finished: [] });
  const now = new Date();
  // Only the newest request for a tab may answer (switching tabs quickly).
  const asked = useRef(0);

  const load = useCallback(async (which: FeedTab) => {
    const mine = ++asked.current;
    setFailed(false);
    try {
      const rows = await fetchFeed(which);
      if (mine !== asked.current) return;
      setPosts(rows);
      setMore(rows.length === PAGE);
    } catch {
      if (mine === asked.current) setFailed(true);
    }
  }, []);
  useEffect(() => {
    setPosts(null);
    void load(tab);
  }, [tab, load]);
  useEffect(() => {
    if (!user) return;
    void Promise.all([fetchSets(user.id), fetchFinishedSessions(user.id)])
      .then(([s, f]) => setHistory({ sets: s.records, finished: f.flatMap((x) => (x.finishedAt ? [x.finishedAt] : [])) }))
      .catch(() => undefined);
  }, [user]);

  // The workout just finished may still be waiting to sync: its sets count too.
  const local: SetRecord[] = (active?.logged ?? []).filter((l) => !l.warmup).map((l) => ({ slug: l.slug, name: active!.planned.find((p) => p.slug === l.slug)?.name ?? l.slug, weightKg: l.weightKg, reps: l.reps, loggedAt: l.loggedAt }));
  const fresh = local.filter((l) => !history.sets.some((s) => s.slug === l.slug && s.loggedAt === l.loggedAt));
  const wins = winsOf([...history.sets, ...fresh], history.finished, now, c.wins);

  const loadMore = async () => {
    const last = posts?.at(-1);
    if (!last) return;
    const rows = await fetchFeed(tab, last).catch(() => null);
    if (!rows) return toast.show(c.loadError, 'error');
    setPosts((p) => [...(p ?? []), ...rows]);
    setMore(rows.length === PAGE);
  };

  const patch = (id: string, kind: Reaction, on: boolean) =>
    setPosts((list) => list?.map((p) => (p.id !== id || p.my_reactions.includes(kind) === on ? p : { ...p, [kind]: p[kind] + (on ? 1 : -1), my_reactions: on ? [...p.my_reactions, kind] : p.my_reactions.filter((k) => k !== kind) })) ?? null);
  const react = async (post: FeedPost, kind: Reaction) => {
    if (!user) return;
    const on = !post.my_reactions.includes(kind);
    const send = async (value: boolean) => {
      patch(post.id, kind, value);
      if (await setReaction(user.id, post.id, kind, value)) return true;
      patch(post.id, kind, !value);
      toast.show(c.reactError, 'error');
      return false;
    };
    if ((await send(on)) && on) toast.show(c.reacted[kind](post.author), 'success', { action: { label: c.undo, onPress: () => void send(false) } });
  };
  const report = async (post: FeedPost) => {
    if (!user) return;
    if (!(await reportPost(user.id, post.id))) return toast.show(c.reportError, 'error');
    setPosts((list) => list?.filter((p) => p.id !== post.id) ?? null);
    toast.show(c.reported, 'success');
  };
  // Deleting waits for the Undo toast to pass; leaving the screen keeps the decision.
  const pending = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const waiting = pending.current;
    return () => {
      for (const [id, timer] of waiting) {
        clearTimeout(timer);
        void deletePost(id);
      }
    };
  }, []);
  const remove = (post: FeedPost) => {
    const before = posts;
    setPosts((list) => list?.filter((p) => p.id !== post.id) ?? null);
    pending.current.set(
      post.id,
      setTimeout(() => {
        pending.current.delete(post.id);
        void deletePost(post.id).then((ok) => {
          if (!ok) toast.show(c.removeError, 'error');
        });
      }, TOAST_MS + 500),
    );
    toast.show(c.removed, 'success', {
      action: {
        label: c.undo,
        onPress: () => {
          clearTimeout(pending.current.get(post.id));
          pending.current.delete(post.id);
          setPosts(before);
        },
      },
    });
  };

  return (
    <Screen onRefresh={() => load(tab)}>
      <PageHeader title={c.title} />
      <Button label={c.shareCta} onPress={() => setSharing(true)} />
      {/* Chips that wrap: a four-part segmented control cuts "Comebacks" short on a phone. */}
      <View accessibilityLabel={c.tabsLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {FEED_TABS.map((k) => (
          <Chip key={k} label={c.tabs[k]} selected={tab === k} onPress={() => setTab(k)} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.violetTint }}>
        <Mascot kind={coach.kind} size={52} bob={false} decorative />
        <Text variant="small" style={{ flex: 1, color: colors.violetText }}>{c.intro[tab]}</Text>
      </View>
      {failed ? <EmptyState kind="error" title={c.loadError} actionLabel={en.common.retry} onAction={() => void load(tab)} /> : null}
      {!failed && posts === null ? <ScreenSkeleton title={false} label={en.common.loading} /> : null}
      {posts && posts.length === 0 ? <Text tone="muted">{c.empty[tab]}</Text> : null}
      {posts?.map((p) => <PostCard key={p.id} post={p} now={now} onReact={(k) => void react(p, k)} onReport={() => void report(p)} onDelete={() => remove(p)} />)}
      {posts && more ? <Button label={c.more} variant="secondary" onPress={() => void loadMore()} /> : null}
      {wins.length > 0 ? (
        <Card testID="your-win" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Mascot kind={coach.kind} mood="cheer" size={56} bob={false} decorative />
          <View style={{ flex: 1 }}>
            <Text variant="caption" tone="muted">{c.yourWin}</Text>
            <Text variant="bodyStrong">{wins[0]!.title}</Text>
          </View>
          <Button label={c.shareShort} variant="tinted" size="medium" onPress={() => setSharing(true)} />
        </Card>
      ) : null}
      <Text variant="small" tone="muted">{c.privacy}</Text>
      <ShareSheet
        visible={sharing}
        wins={wins}
        coach={coach.kind}
        onClose={() => setSharing(false)}
        onPosted={() => {
          setSharing(false);
          void load(tab);
        }}
      />
    </Screen>
  );
}
