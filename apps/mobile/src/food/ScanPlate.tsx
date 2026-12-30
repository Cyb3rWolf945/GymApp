import { View } from 'react-native';
import { type ConfirmItem, type Dish } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Plate } from '../ui/FoodArt';
import { Text } from '../ui';

const SIZE = 220;
/** Where the tags sit over the plate (share of the box), for up to three foods. */
const SPOTS = [
  { top: '22%', right: 0 },
  { top: '46%', left: 0 },
  { bottom: '6%', right: '14%' },
] as const;

/** The scanned plate with a tag per food ("Chicken · 150 g"); the grams follow the portion. */
export function ScanPlate({ dish, items }: { dish: Dish; items: readonly ConfirmItem[] }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View testID="scan-plate" style={{ width: '100%', maxWidth: 340, alignSelf: 'center', height: SIZE + spacing.xl, alignItems: 'center', justifyContent: 'center' }}>
      <Plate dish={dish} size={SIZE} />
      {items.slice(0, SPOTS.length).map((i, n) => (
        <View key={i.key} testID="scan-tag" style={[{ position: 'absolute', maxWidth: '62%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs }, SPOTS[n]]}>
          <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime }} />
          <View style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.card }}>
            <Text variant="caption" numberOfLines={1}>{en.food.photo.tag(i.name, Math.round(i.grams))}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
