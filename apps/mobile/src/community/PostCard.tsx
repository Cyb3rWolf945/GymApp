import { Pressable, View } from 'react-native';
import { avatarIndex, REACTION_KINDS, timeAgo } from '@gymapp/shared';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Card, IconAction, Mascot, Text } from '../ui';
import type { FeedPost, PostKind, Reaction } from './api';

const c = en.community;

/** The coloured middle of a post: what happened, with the author's coach cheering. */
export function HeroBlock({ kind, title, detail, coach }: { kind: PostKind; title: string; detail: string; coach: FeedPost['coach_kind'] }) {
  const { colors, radius, spacing } = useTheme();
  const [bg, fg] = {
    record: [colors.violetDeep, colors.onViolet],
    first: [colors.teal, colors.onTeal],
    comeback: [colors.sun, colors.onAccent],
    milestone: [colors.coralStrong, colors.onViolet],
  }[kind];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: bg }}>
      <Mascot kind={coach ?? 'kett'} mood="cheer" size={64} bob={false} decorative />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" style={{ color: fg }}>{c.kinds[kind].toUpperCase()}</Text>
        <Text variant="title" style={{ color: fg }}>{title}</Text>
        {detail ? <Text variant="small" style={{ color: fg }}>{detail}</Text> : null}
      </View>
    </View>
  );
}

interface Props {
  post: FeedPost;
  now: Date;
  onReact: (kind: Reaction) => void;
  /** Report someone else's post, or delete an own one. */
  onReport: () => void;
  onDelete: () => void;
}

export function PostCard({ post, now, onReact, onReport, onDelete }: Props) {
  const { colors, radius, spacing } = useTheme();
  // Deep colours only: white initials stay readable on each.
  const avatars = [colors.coralStrong, colors.skyStrong, colors.violetDeep, colors.onTeal];
  const ago = timeAgo(post.created_at, now);
  const meta = [post.place ? c.places[post.place] : null, c.ago[ago.unit](ago.n)].filter(Boolean).join(' · ');
  const looks: Record<Reaction, { off: [string, string]; on: [string, string] }> = {
    me_too: { off: [colors.violetTint, colors.violetText], on: [colors.violetDeep, colors.onViolet] },
    inspired: { off: [colors.sunTint, colors.onSun], on: [colors.sun, colors.onAccent] },
    high_five: { off: [colors.tealTint, colors.onTealTint], on: [colors.teal, colors.onTeal] },
  };
  return (
    <Card testID="community-post" style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View aria-hidden style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: avatars[avatarIndex(post.author, avatars.length)] }}>
          <Text variant="bodyStrong" style={{ color: colors.onViolet }}>{post.author.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{post.mine ? c.you(post.author) : post.author}</Text>
          <Text variant="caption" tone="muted">{meta}</Text>
        </View>
        {post.goal && c.goals[post.goal] ? (
          <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.violetTint }}>
            <Text variant="caption" style={{ color: colors.violetText }}>{c.goals[post.goal]}</Text>
          </View>
        ) : null}
        <IconAction icon={post.mine ? 'trash-outline' : 'flag-outline'} label={post.mine ? c.remove : c.report} onPress={post.mine ? onDelete : onReport} hideLabel />
      </View>
      <HeroBlock kind={post.kind} title={post.title} detail={post.detail} coach={post.coach_kind} />
      {post.text ? <Text>{post.text}</Text> : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {REACTION_KINDS.map((kind) => {
          const on = post.my_reactions.includes(kind);
          const [bg, fg] = looks[kind][on ? 'on' : 'off'];
          return (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={c.reactionLabel(c.reactions[kind], post[kind])}
              accessibilityState={{ selected: on }}
              aria-pressed={on}
              onPress={() => onReact(kind)}
              style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md, backgroundColor: bg, ...solidShadow(colors.cardShadow, DEPTH.small) }}
            >
              <Text variant="caption" style={{ color: fg }} aria-hidden>{`${c.reactions[kind]} ${post[kind]}`}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
