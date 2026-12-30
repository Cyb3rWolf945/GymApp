import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { dateKey } from '@gymapp/shared';
import { en } from '../copy/en';
import { DEPTH, solidShadow, useTheme } from '../theme';
import { Icon, Text } from '../ui';
import { fetchFeed } from './api';

/** The teal way into the Community from Today, with how many people like you shared a win today. */
export function CommunityShortcut() {
  const { colors, radius, spacing } = useTheme();
  const router = useRouter();
  const [count, setCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const today = dateKey(new Date());
      void fetchFeed('like_you').then(
        (posts) => setCount(new Set(posts.filter((p) => !p.mine && dateKey(new Date(p.created_at)) === today).map((p) => p.author)).size),
        () => setCount(0),
      );
    }, []),
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={en.community.shortcut(count)}
      onPress={() => router.push('/community')}
      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.tealTint, ...solidShadow(colors.tealShadow, DEPTH.button) }}
    >
      <Icon name="people" size={22} color={colors.onTealTint} />
      <Text variant="bodyStrong" style={{ flex: 1, color: colors.onTealTint }}>{en.community.shortcut(count)}</Text>
      <Icon name="chevron-forward" size={18} color={colors.onTealTint} />
    </Pressable>
  );
}
