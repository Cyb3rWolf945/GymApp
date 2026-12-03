import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { type WeekVolume, averageVolume, formatVolumeKg, niceCeiling, weekOverWeek } from '@gymapp/shared';
import { en } from '../copy/en';
import { useRunProgress } from '../motion';
import { useTheme } from '../theme';
import { Text } from '../ui';

const p = en.home.progress;
const H = 140;
const AXIS_W = 52;

/** Eased 0 to 1: the bars rise quickly and settle. */
const rise = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

const shortWeek = (weekStart: string) => new Date(`${weekStart}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/**
 * Weekly training volume: one bar per week, the current week in the brand colour, empty weeks as gaps (a thin tick), a
 * dashed line for the 4-week average and a y axis with round values. Tap (or hover or focus) a bar for the exact value and
 * the number of sessions. A summary above compares this week with last week.
 */
export function VolumeChart({ weeks }: { weeks: readonly WeekVolume[] }) {
  const { colors, radius, spacing } = useTheme();
  const [picked, setPicked] = useState<number | null>(null);
  const t = rise(useRunProgress(`${weeks.length}:${weeks[weeks.length - 1]?.volume ?? ''}`, 600));
  const avg = averageVolume(weeks);
  const top = niceCeiling(Math.max(avg ?? 0, ...weeks.map((w) => w.volume)));
  const y = (v: number) => (v / top) * (H - 4);
  const cmp = weekOverWeek(weeks);
  const shown = weeks[picked ?? weeks.length - 1];
  const summary = !cmp
    ? null
    : cmp.thisWeek === 0
      ? p.volumeNoneYet
      : cmp.changePercent === null
      ? p.volumeWeek(formatVolumeKg(cmp.thisWeek))
      : cmp.changePercent === 0
        ? p.volumeSame(formatVolumeKg(cmp.thisWeek))
        : cmp.changePercent > 0
          ? p.volumeUp(formatVolumeKg(cmp.thisWeek), cmp.changePercent)
          : p.volumeDown(formatVolumeKg(cmp.thisWeek), Math.abs(cmp.changePercent));
  const readout = !shown ? '' : shown.sessions === 0 ? p.volumeNone(shortWeek(shown.weekStart)) : p.volumeWeekLine(shortWeek(shown.weekStart), shown.volume.toLocaleString('en-US'), shown.sessions);
  const labelEvery = weeks.length > 8 ? 3 : 2;

  return (
    <View style={{ gap: spacing.sm }}>
      {summary ? <Text testID="volume-summary" variant="bodyStrong">{summary}</Text> : null}
      <View testID="volume-chart" accessible={false} style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ width: AXIS_W, height: H, justifyContent: 'space-between', alignItems: 'flex-end' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
          <Text variant="caption" tone="muted">{formatVolumeKg(top)}</Text>
          <Text variant="caption" tone="muted">{formatVolumeKg(top / 2)}</Text>
          <Text variant="caption" tone="muted">0</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
            {[0.5, 1].map((f) => (
              <View key={f} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: y(top * f), borderTopWidth: 1, borderTopColor: colors.divider, opacity: 0.6 }} />
            ))}
            {avg !== null && avg > 0 ? (
              <View testID="volume-average" pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: y(avg), borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: colors.accent2, zIndex: 2 }} />
            ) : null}
            {weeks.map((w, i) => {
              const h = w.volume > 0 ? Math.max(4, y(w.volume)) * t : 2;
              return (
                <Pressable
                  key={w.weekStart}
                  testID={`volume-bar-${i}`}
                  accessibilityRole="button"
                  accessibilityLabel={w.sessions === 0 ? p.volumeNone(shortWeek(w.weekStart)) : p.volumeWeekLine(shortWeek(w.weekStart), w.volume.toLocaleString('en-US'), w.sessions)}
                  onPress={() => setPicked(i)}
                  onHoverIn={() => setPicked(i)}
                  onHoverOut={() => setPicked(null)}
                  onFocus={() => setPicked(i)}
                  style={{ flex: 1, height: H, justifyContent: 'flex-end' }}
                >
                  <View
                    style={{
                      height: h,
                      borderTopLeftRadius: Math.min(radius.sm, 6),
                      borderTopRightRadius: Math.min(radius.sm, 6),
                      backgroundColor: w.volume > 0 ? colors.chart[0] : colors.divider,
                      opacity: w.current ? 1 : picked === i ? 0.8 : 0.45,
                    }}
                  />
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: spacing.xs }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
            {weeks.map((w, i) => (
              <View key={w.weekStart} style={{ flex: 1, height: 16, alignItems: 'center' }}>
                {(weeks.length - 1 - i) % labelEvery === 0 ? <Text variant="caption" tone="muted" style={{ position: 'absolute', width: 56, textAlign: 'center' }}>{shortWeek(w.weekStart)}</Text> : null}
              </View>
            ))}
          </View>
        </View>
      </View>
      <Text testID="volume-readout" tone="muted">{readout}</Text>
      {avg !== null ? <Text testID="volume-average-label" variant="small" tone="muted">{p.volumeAverage(formatVolumeKg(avg))}</Text> : null}
    </View>
  );
}
