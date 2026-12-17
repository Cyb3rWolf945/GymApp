import { type ComponentRef, useEffect, useRef } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useTheme } from '../theme';
import { wheelIndexAt, wheelOffset, wheelStep } from './designLogic';
import { Text } from './Text';

export interface WheelItem<T extends string | number> {
  value: T;
  label: string;
}

const ROW = 44;
const VISIBLE = 5;

/**
 * An iOS wheel picker: a column of rows that scroll and snap, the middle row in a rounded highlight (a number such as weight, reps,
 * rest or minutes). The same scroll-snap wheel on every platform. A screen reader gets an adjustable value (swipe up and down), and
 * the arrow keys move it on the web.
 */
export function WheelPicker<T extends string | number>({ items, value, onChange, label, rows = VISIBLE }: { items: readonly WheelItem<T>[]; value: T; onChange: (v: T) => void; label: string; rows?: 3 | 5 }) {
  const { colors, radius } = useTheme();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = Math.max(0, items.findIndex((i) => i.value === value));
  // Put the wheel on the value when it changes from outside (and on first show).
  // Our own scroll ends with a scroll event too; it must not be read back as a choice (it would undo a key press that came meanwhile).
  const programmaticUntil = useRef(0);
  useEffect(() => {
    programmaticUntil.current = Date.now() + 300;
    scroll.current?.scrollTo({ y: wheelOffset(index, ROW), animated: false });
  }, [index]);
  const settle = (y: number) => {
    if (Date.now() < programmaticUntil.current) return;
    const i = wheelIndexAt(y, ROW, items.length);
    if (i !== index && items[i]) onChange(items[i].value);
  };
  // Keys can come faster than a re-render: step from the row we last chose, not the one last drawn.
  const latest = useRef(index);
  latest.current = index;
  const move = (dir: 1 | -1) => {
    const i = wheelStep(latest.current, dir, items.length);
    if (i !== latest.current && items[i]) {
      latest.current = i;
      onChange(items[i].value);
    }
  };
  const pad = ((rows - 1) / 2) * ROW;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index]?.label ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      // @ts-expect-error web-only keyboard handling
      onKeyDown={(e: { key: string; preventDefault: () => void }) => {
        const dir = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        move(dir);
      }}
      tabIndex={0}
      style={{ height: ROW * rows, justifyContent: 'center' }}
    >
      {/* The highlight band behind the middle row. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: pad, height: ROW, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt }} />
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        contentContainerStyle={{ paddingVertical: pad }}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={(e) => Platform.OS === 'web' && settle(e.nativeEvent.contentOffset.y)}
        // @ts-expect-error web-only scroll snapping
        style={Platform.OS === 'web' ? { scrollSnapType: 'y mandatory', overscrollBehavior: 'contain' } : undefined}
      >
        {items.map((item, i) => (
          <View key={String(item.value)} style={{ height: ROW, alignItems: 'center', justifyContent: 'center', ...(Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as object) : null) }}>
            <Text variant="title3" style={{ color: i === index ? colors.label : colors.tertiaryLabel }}>{item.label}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
