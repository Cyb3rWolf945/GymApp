import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { en } from '../../src/copy/en';
import { useCoach } from '../../src/coach/useCoach';
import { createCommunityPost, fetchCommunityFeed, fetchLatestWin, reportPost, setReaction } from '../../src/community/api';
import { PostCard } from '../../src/community/PostCard';
import { ShareWinSheet } from '../../src/community/ShareWinSheet';
import { type CommunityPost, type FeedTab, FEED_TABS, toggleReaction, type ReactionKind, type ShareWin } from '../../src/community/logic';
import { DEPTH, fonts, solidShadow, useTheme } from '../../src/theme';
import { Button } from '../../src/ui/Button';
import { Icon } from '../../src/ui/Icon';
import { Mascot } from '../../src/ui/Mascot';
import { Screen } from '../../src/ui/Screen';
import { ScreenSkeleton } from '../../src/ui/Skeleton';
import { Text } from '../../src/ui/Text';
import { useToast } from '../../src/ui/Toast';
import { selectLoadState } from '../../src/ui/logic';
import { useScreenTitle } from '../../src/ui/screenTitle';

export default function Community() {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const toast = useToast();
  const { kind: coachKind } = useCoach();
  const params = useLocalSearchParams<{ share?: string }>();
  useScreenTitle(en.community.title);

  const [tab, setTab] = useState<FeedTab>('like_you');
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [latestWin, setLatestWin] = useState<ShareWin | null>(null);
  const [sheetOpen, setSheetOpen] = useState(params.share === '1');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const reqId = useRef(0);

  const load = useCallback(async (nextTab: FeedTab, isRefresh = false) => {
    const id = ++reqId.current;
    if (!isRefresh) setFailed(false);
    try {
      const rows = await fetchCommunityFeed(nextTab);
      if (id !== reqId.current) return;
      setPosts(rows);
      setLoaded(true);
      setFailed(false);
    } catch {
      if (id !== reqId.current) return;
      setLoaded(true);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    setLoaded(false);
    void load(tab);
  }, [load, tab]);

  useEffect(() => {
    void fetchLatestWin()
      .then((win) => setLatestWin(win))
      .catch(() => undefined);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load(tab, true);
    setRefreshing(false);
  }, [load, tab]);

  const loadState = selectLoadState({ loaded: loaded || refreshing, failed, count: posts.length, hadData: loaded });

  const handleReact = useCallback(
    async (post: CommunityPost, kind: ReactionKind) => {
      const wasOn = post.myReactions.includes(kind);
      setPosts((prev) => prev.map((p) => (p.id === post.id ? toggleReaction(p, kind) : p)));
      try {
        await setReaction(post.id, kind, !wasOn);
        if (!wasOn && kind === 'me_too') {
          toast.show(en.community.meTooToastTitle(post.author), 'coach', {
            detail: en.community.meTooToastDetail,
            mascot: post.coachKind,
            action: {
              label: en.home.missed.undo,
              onPress: () => {
                setPosts((prev) => prev.map((p) => (p.id === post.id ? toggleReaction(p, kind) : p)));
                void setReaction(post.id, kind, false).catch(() => undefined);
              },
            },
          });
        }
      } catch {
        setPosts((prev) => prev.map((p) => (p.id === post.id ? toggleReaction(p, kind) : p)));
        toast.show(en.community.reactionError, 'error');
      }
    },
    [toast],
  );

  const handleReport = useCallback(
    async (post: CommunityPost) => {
      const previous = posts;
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      try {
        await reportPost(post.id);
        toast.show(en.community.reportedToast, 'success');
      } catch {
        setPosts(previous);
        toast.show(en.community.reportError, 'error');
      }
    },
    [posts, toast],
  );

  const submitShare = useCallback(
    async (input: { kind: 'record' | 'first' | 'comeback' | 'milestone'; title: string; detail: string; text: string }) => {
      setPosting(true);
      setPostError('');
      const result = await createCommunityPost(input);
      setPosting(false);
      if (!result.ok) {
        setPostError(result.error || en.community.shareSheet.postError);
        return;
      }
      setSheetOpen(false);
      toast.show(en.community.shareSheet.postedToast, 'success');
      void load(tab, true);
    },
    [load, tab, toast],
  );

  const yourWinTitle = latestWin?.title ?? en.community.yourWinFallback;

  return (
    <Screen onRefresh={onRefresh} style={{ paddingHorizontal: 20, paddingTop: spacing.sm, gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Text variant="display" accessibilityRole="header" aria-level={1} style={{ flex: 1, fontSize: 30, lineHeight: 36 }}>{en.community.title}</Text>
        <Pressable
          onPress={() => {
            setPostError('');
            setSheetOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={en.community.shareCta}
          style={[
            {
              height: 44,
              paddingHorizontal: 14,
              borderRadius: radius.sm,
              minHeight: minTapTarget,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.lime,
            },
            solidShadow(colors.limeShadow, DEPTH.button),
          ]}
        >
          <Text style={{ color: colors.onAccent, fontFamily: fonts.title, fontSize: 14, lineHeight: 18, fontWeight: '900' }}>{en.community.shareCta}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={en.community.tabsLabel}
        contentContainerStyle={{ flexDirection: 'row', gap: 8 }}
      >
        {FEED_TABS.map((value) => {
          const selected = value === tab;
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityLabel={en.community.tabs[value]}
              accessibilityState={{ selected }}
              aria-selected={selected}
              onPress={() => setTab(value)}
              style={[
                {
                  height: 40,
                  paddingHorizontal: 14,
                  borderRadius: radius.sm,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: selected ? colors.ink : colors.card,
                },
                solidShadow(selected ? colors.shadow.color : colors.cardShadow, DEPTH.small),
              ]}
            >
              <Text numberOfLines={1} style={{ color: selected ? colors.onSpotlight : colors.label, fontFamily: fonts.title, fontSize: 13, lineHeight: 17, fontWeight: '900' }}>
                {en.community.tabs[value]}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 8,
          paddingRight: 12,
          paddingLeft: 4,
          borderRadius: radius.lg,
          backgroundColor: colors.violetTint,
        }}
      >
        <Mascot kind={coachKind} mood="happy" size={52} decorative />
        <Text variant="small" style={{ flex: 1, color: colors.violetText }}>{en.community.intros[tab]}</Text>
      </View>

      {loadState === 'loading' ? (
        <View style={{ gap: spacing.sm, alignItems: 'center' }}>
          <Mascot kind={coachKind} mood="think" size={56} decorative />
          <ScreenSkeleton cards={2} label={en.common.loading} />
        </View>
      ) : null}

      {loadState === 'error' ? (
        <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md }}>
          <Mascot kind={coachKind} mood="sad" size={88} decorative />
          <Text variant="body" style={{ textAlign: 'center' }}>{en.community.loadError}</Text>
          <Button label={en.community.retry} variant="secondary" size="medium" onPress={() => void load(tab, true)} />
        </View>
      ) : null}

      {loadState === 'empty' ? (
        <View style={{ alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md }}>
          <Mascot kind={coachKind} mood="happy" size={88} decorative />
          <Text variant="bodyStrong" style={{ textAlign: 'center' }}>{en.community.emptyTitle}</Text>
          <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>{en.community.emptyBody}</Text>
          <Button
            label={en.community.shareCta}
            variant="secondary"
            size="medium"
            onPress={() => {
              setPostError('');
              setSheetOpen(true);
            }}
          />
        </View>
      ) : null}

      {loadState === 'ready'
        ? posts.map((post) => <PostCard key={post.id} post={post} onReact={(p, k) => void handleReact(p, k)} onReport={(p) => void handleReport(p)} />)
        : null}

      <View
        style={[
          { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 14, borderRadius: 24, backgroundColor: colors.spotlight },
          solidShadow(colors.cardShadow, DEPTH.small),
        ]}
      >
        <Mascot kind={coachKind} mood="cheer" size={62} decorative />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" style={{ color: colors.lime, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            {en.community.yourWinTitle}
          </Text>
          <Text style={{ color: colors.onSpotlight, fontFamily: fonts.title, fontSize: 17, lineHeight: 22, fontWeight: '900' }}>{yourWinTitle}</Text>
          <Text variant="caption" style={{ color: colors.spotlightMuted }}>{en.community.yourWinHint}</Text>
        </View>
        <Pressable
          onPress={() => {
            setPostError('');
            setSheetOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={en.community.yourWinCta}
          style={[
            {
              height: 44,
              paddingHorizontal: 14,
              borderRadius: radius.sm,
              minHeight: minTapTarget,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.lime,
            },
            solidShadow(colors.limeShadow, DEPTH.button),
          ]}
        >
          <Text style={{ color: colors.onAccent, fontFamily: fonts.title, fontSize: 14, lineHeight: 18, fontWeight: '900' }}>{en.community.yourWinCta}</Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: spacing.sm }}>
        <Icon name="lock-closed-outline" size={15} tone="muted" />
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>{en.community.privacy}</Text>
      </View>

      <ShareWinSheet
        visible={sheetOpen}
        initialWin={latestWin}
        coachKind={coachKind}
        busy={posting}
        error={postError}
        onClose={() => setSheetOpen(false)}
        onSubmit={(input) => void submitShare(input)}
      />
    </Screen>
  );
}
