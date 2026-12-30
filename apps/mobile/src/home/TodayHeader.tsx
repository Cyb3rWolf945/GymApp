import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { type WeekChip, WEEKDAY_LABELS, type Weekday } from '@gymapp/shared';
import { en } from '../copy/en';
import { fonts, SCREEN_PADDING, useBreakpoint, useTheme } from '../theme';
import { Icon, Text } from '../ui';

const DOT = 40;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

interface Props {
  name: string | null;
  now: Date;
  streak: number;
  chips: readonly WeekChip[];
  dates: readonly Date[];
  /** The short workout name under each scheduled or done day. */
  dayLabels: Partial<Record<Weekday, string>>;
  onProfile: () => void;
  /** Settings has no tab on a phone, so it opens from here; wider windows have it in the sidebar. */
  onSettings?: () => void;
  /** Opens the coach chat (Elite). Shown only when the chat feature is switched on. */
  onChat?: () => void;
  /** Opens the notifications inbox; renders the bell on the right when given. */
  onNotifications?: () => void;
  /** Shows the coral dot on the bell when there is at least one unread notification. */
  hasUnread?: boolean;
}

/** The violet top of Today: avatar, date and name, streak and the week. */
export function TodayHeader({ name, now, streak, chips, dates, dayLabels, onProfile, onSettings, onChat, onNotifications, hasUnread = false }: Props) {
  const { colors, radius, spacing } = useTheme();
  const bp = useBreakpoint();
  const t = en.home.header;
  const w = en.home.week;
  const first = name?.trim().split(/\s+/)[0];
  const white = colors.onViolet;
  // Compact round buttons: 36 px visible plus `hitSlop` keeps a ≥44 px tap target and leaves room for the greeting.
  const round = { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' } as const;
  // On a phone the block reaches the screen's edges; wider windows keep it as a rounded card in the column.
  const bleed = bp === 'compact' ? { marginHorizontal: -SCREEN_PADDING[bp], marginTop: -SCREEN_PADDING[bp], borderBottomLeftRadius: 32, borderBottomRightRadius: 32 } : { borderRadius: radius.xl };
  return (
    <View testID="today-header" style={[{ backgroundColor: colors.head, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' }, bleed]}>
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', right: -60, top: -50 }}>
        <Svg width={220} height={220}>
          <Circle cx={110} cy={110} r={100} fill={colors.headCircle} />
          <Circle cx={110} cy={110} r={58} fill={colors.head} />
        </Svg>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.profile} hitSlop={6} onPress={onProfile} style={[round, { backgroundColor: colors.sun, borderWidth: 3, borderColor: white, overflow: 'hidden' }]}>
          <Svg width={30} height={30} viewBox="0 0 34 34" aria-hidden>
            <Circle cx={17} cy={12} r={7} fill={colors.onAccent} />
            <Path d="M4 34c0-8 6-12 13-12s13 4 13 12z" fill={colors.violet} />
          </Svg>
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="caption" numberOfLines={1} style={{ color: white }}>{`${WEEKDAY_LABELS[chips.find((c) => c.today)?.day ?? 'mon']}, ${now.getDate()} ${MONTHS[now.getMonth()]}`}</Text>
          <Text accessibilityRole="header" aria-level={1} numberOfLines={1} style={{ fontFamily: fonts.title, fontSize: 22, lineHeight: 26, color: white }}>{first ? t.hello(first) : t.helloFallback}</Text>
        </View>
        {onChat ? (
          <Pressable accessibilityRole="button" accessibilityLabel={en.chat.todayButton} hitSlop={6} onPress={onChat} style={[round, { backgroundColor: colors.headButton }]}>
            <Icon name="chatbubble-ellipses-outline" size={18} color={white} />
          </Pressable>
        ) : null}
        {onNotifications ? (
          <Pressable accessibilityRole="button" accessibilityLabel={en.home.notifications.title} hitSlop={6} onPress={onNotifications} style={[round, { backgroundColor: colors.headButton }]}>
            <Icon name="notifications-outline" size={18} color={white} />
            {hasUnread ? (
              <View
                aria-hidden
                style={{ position: 'absolute', top: 6, right: 7, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.coral, borderWidth: 2, borderColor: colors.headButton }}
              />
            ) : null}
          </Pressable>
        ) : null}
        {onSettings ? (
          <Pressable accessibilityRole="button" accessibilityLabel={en.home.tabs.settings} hitSlop={6} onPress={onSettings} style={[round, { backgroundColor: colors.headButton }]}>
            <Icon name="settings-outline" size={18} color={white} />
          </Pressable>
        ) : null}
        <View accessible accessibilityRole="text" accessibilityLabel={t.streak(streak)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, height: 36, paddingHorizontal: 10, borderRadius: 18, backgroundColor: colors.card }}>
          <Icon name="flame" size={16} color={streak > 0 ? colors.coralDeep : colors.muted} />
          <Text variant="bodyStrong" aria-hidden>{String(streak)}</Text>
        </View>
      </View>
      <View accessibilityRole="list" accessibilityLabel={w.title} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {chips.map((chip, i) => {
          const missed = chip.state === 'missed';
          const done = chip.state === 'done';
          const today = chip.today && !done && !missed;
          const label = missed ? en.home.missed.label : (done || chip.state === 'planned' ? dayLabels[chip.day] : undefined);
          return (
            <View key={chip.day} accessible accessibilityRole="text" accessibilityLabel={`${WEEKDAY_LABELS[chip.day]}: ${w[chip.state]}${chip.today ? `, ${w.today}` : ''}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <Text variant="caption" aria-hidden style={{ color: white }}>{LETTERS[i]}</Text>
              <View
                style={{
                  width: DOT,
                  height: DOT,
                  borderRadius: DOT / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: done ? colors.lime : today ? white : missed ? colors.headMissed : 'transparent',
                  borderWidth: missed || (chip.state === 'planned' && !today) ? 2.5 : 0,
                  borderColor: missed ? colors.missed.stripe : colors.headPlanned,
                  borderStyle: missed ? 'dashed' : 'solid',
                }}
              >
                {missed ? (
                  <Svg width={DOT} height={DOT} viewBox="0 0 44 44" style={{ position: 'absolute' }} aria-hidden>
                    <Path d="M14 14l16 16M30 14L14 30" stroke={colors.missed.stripe} strokeWidth={3} strokeLinecap="round" />
                  </Svg>
                ) : null}
                <Text variant="bodyStrong" aria-hidden style={{ color: done ? colors.onAccent : today ? colors.onHeadToday : white }}>{String(dates[i].getDate())}</Text>
              </View>
              <Text variant="caption" aria-hidden numberOfLines={1} style={{ color: white, minHeight: 16 }}>{label ?? ' '}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
