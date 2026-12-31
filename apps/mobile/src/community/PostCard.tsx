import { useMemo, useRef, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { NATIVE_DRIVER, useHaptics, useReducedMotion } from '../motion';
import { en } from '../copy/en';
import { DEPTH, fonts, motion, solidShadow, useTheme } from '../theme';
import { Card } from '../ui/Card';
import { ContextMenuSheet } from '../ui/ContextMenu';
import { Icon } from '../ui/Icon';
import { Mascot } from '../ui/Mascot';
import { Text } from '../ui/Text';
import {
  avatarColor,
  formatPostMeta,
  goalKey,
  heroTokensForKind,
  initials,
  placeKey,
  REACTION_KINDS,
  type CommunityPost,
  type ReactionKind,
} from './logic';

interface Props {
  post: CommunityPost;
  onReact: (post: CommunityPost, kind: ReactionKind) => void;
  onReport: (post: CommunityPost) => void;
}

const REACTION_ORDER: readonly ReactionKind[] = REACTION_KINDS;

export function PostCard({ post, onReact, onReport }: Props) {
  const { colors, radius, minTapTarget } = useTheme();
  const reduced = useReducedMotion();
  const haptics = useHaptics();
  const [menuVisible, setMenuVisible] = useState(false);
  const pops = useRef<Record<ReactionKind, Animated.Value>>({
    me_too: new Animated.Value(1),
    inspired: new Animated.Value(1),
    high_five: new Animated.Value(1),
  }).current;

  const avatarKey = avatarColor(post.author);
  const hero = heroTokensForKind(post.kind);
  const goalLabelKey = goalKey(post.goal);

  const meta = useMemo(
    () =>
      formatPostMeta(post, {
        place: (p) => {
          const key = placeKey(p);
          return key ? en.community.places[key] : '';
        },
        daysPerWeek: (n) => en.community.daysPerWeek(n),
      }),
    [post],
  );

  const goalText = goalLabelKey ? en.onboarding.steps.goal.options[goalLabelKey] : null;
  const bgColor = colors[hero.bg as keyof typeof colors] as string;
  const textColor = colors[hero.text as keyof typeof colors] as string;
  const kickerColor = colors[hero.kicker as keyof typeof colors] as string;

  const react = (kind: ReactionKind) => {
    haptics();
    if (!reduced) {
      Animated.sequence([
        Animated.timing(pops[kind], { toValue: motion.popScale ?? 1.18, duration: 90, useNativeDriver: NATIVE_DRIVER }),
        Animated.spring(pops[kind], { toValue: 1, ...motion.springs.selection, useNativeDriver: NATIVE_DRIVER }),
      ]).start();
    }
    onReact(post, kind);
  };

  const actions = useMemo(
    () => [
      {
        label: en.community.report,
        destructive: true,
        onPress: () => {
          setMenuVisible(false);
          onReport(post);
        },
      },
    ],
    [onReport, post],
  );

  return (
    <>
      <Pressable onLongPress={() => setMenuVisible(true)} accessibilityLabel={`${post.author} ${post.title}`} delayLongPress={350}>
        <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 12 }}>
            <View
              accessible={false}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors[avatarKey],
              }}
            >
              <Text variant="bodyStrong" style={{ color: colors.onViolet }}>{initials(post.author)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{post.author}</Text>
              {meta ? <Text variant="caption" tone="muted">{meta}</Text> : null}
            </View>
            {goalText ? (
              <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: colors.violetTint }}>
                <Text variant="caption" style={{ color: colors.violetText }}>{goalText}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => setMenuVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={en.community.moreActions}
              style={{ minWidth: minTapTarget, minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="ellipsis-horizontal" size={20} tone="muted" />
            </Pressable>
          </View>

          <View
            style={{
              marginHorizontal: 14,
              marginTop: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              paddingLeft: 8,
              paddingRight: 14,
              borderRadius: 20,
              backgroundColor: bgColor,
            }}
          >
            <Mascot kind={post.coachKind} mood="cheer" size={64} decorative />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption" style={{ color: kickerColor, textTransform: 'uppercase', letterSpacing: 0.5, opacity: 0.85 }}>
                {en.community.kinds[post.kind]}
              </Text>
              <Text variant="title" style={{ color: textColor, fontSize: 22, lineHeight: 24 }}>{post.title}</Text>
              {post.detail ? (
                <Text variant="small" style={{ color: textColor, opacity: 0.9 }}>{post.detail}</Text>
              ) : null}
            </View>
          </View>

          {post.text ? (
            <Text variant="small" style={{ paddingHorizontal: 14, paddingTop: 10, color: colors.label }}>
              {post.text}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12 }}>
            {REACTION_ORDER.map((kind) => {
              const active = post.myReactions.includes(kind);
              const count = post.counts[kind];
              const label = en.community.reactions[kind];
              const palette =
                kind === 'me_too'
                  ? active
                    ? { bg: colors.violetDeep, fg: colors.onViolet, shadow: colors.ink }
                    : { bg: colors.violetTint, fg: colors.violetText, shadow: colors.violetShadow }
                  : kind === 'inspired'
                    ? active
                      ? { bg: colors.sun, fg: colors.onSun, shadow: colors.ink }
                      : { bg: colors.sunTint, fg: colors.onSun, shadow: colors.sunShadow }
                    : active
                      ? { bg: colors.tealDeep, fg: colors.onViolet, shadow: colors.ink }
                      : { bg: colors.tealTint, fg: colors.onTealTint, shadow: colors.tealShadow };
              return (
                <Animated.View key={kind} style={{ flex: 1, transform: [{ scale: pops[kind] }] }}>
                  <Pressable
                    onPress={() => react(kind)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    aria-pressed={active}
                    accessibilityLabel={`${label} ${count}`}
                    style={[
                      {
                        minHeight: 40,
                        borderRadius: radius.sm,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 8,
                        backgroundColor: palette.bg,
                      },
                      solidShadow(palette.shadow, DEPTH.small),
                    ]}
                  >
                    <Text numberOfLines={1} style={{ color: palette.fg, fontFamily: fonts.title, fontSize: 13, lineHeight: 17, fontWeight: '900' }}>
                      {label} <Text style={{ color: palette.fg, fontFamily: fonts.title, fontSize: 13, lineHeight: 17, fontWeight: '900', opacity: 0.75 }}>{count}</Text>
                    </Text>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </Card>
      </Pressable>

      <ContextMenuSheet
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        title={en.community.moreActions}
        actions={actions}
      />
    </>
  );
}
