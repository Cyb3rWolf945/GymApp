import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { type ConfirmItem, type Dish } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { fonts } from '../theme/tokens';
import { Text } from '../ui';
import { Plate } from '../ui/FoodArt';

/** The stage box the mockup draws the viewfinder in: 390 × 470 (the plate is 240 px at y = 105). */
export const STAGE_WIDTH = 390;
export const STAGE_HEIGHT = 470;
const PLATE_SIZE = 240;
/** Where the tags sit over the plate, for up to three foods. */
const SPOTS = [
  { top: 196, left: 226 },
  { top: 232, left: 40 },
  { top: 318, left: 150 },
] as const;

/**
 * The scanned plate on the dark camera stage: a lime viewfinder around the plate and a tag per food
 * ("Chicken · 150 g"); the grams follow the portion.
 */
export function ScanPlate({ dish, items }: { dish: Dish; items: readonly ConfirmItem[] }) {
  const { colors } = useTheme();
  return (
    <View testID="scan-plate" style={{ width: '100%', maxWidth: STAGE_WIDTH, height: STAGE_HEIGHT, alignSelf: 'center' }}>
      <Svg width="100%" height={STAGE_HEIGHT} viewBox="0 0 390 470" aria-hidden style={{ position: 'absolute', top: 0, left: 0, zIndex: 0 }}>
        <Circle cx="195" cy="250" r="150" fill={colors.cameraStagePlate} />
        <Path
          d="M70 120v-30a12 12 0 0 1 12-12h30M278 78h30a12 12 0 0 1 12 12v30M320 330v30a12 12 0 0 1-12 12h-30M112 372H82a12 12 0 0 1-12-12v-30"
          fill="none"
          stroke={colors.lime}
          strokeWidth="6"
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ position: 'absolute', top: 105, left: 0, right: 0, alignItems: 'center', zIndex: 1 }}>
        <Plate dish={dish} size={PLATE_SIZE} />
      </View>
      {items.slice(0, SPOTS.length).map((i, n) => (
        <View key={i.key} testID="scan-tag" style={[{ position: 'absolute', zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '78%' }, SPOTS[n]]}>
          <View aria-hidden style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime, boxShadow: `0px 0px 0px 3px ${colors.cameraStageDotGlow}` }} />
          <View style={{ paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.cameraStageInk }}>
            <Text numberOfLines={1} style={{ fontFamily: fonts.title, fontSize: 12, lineHeight: 16, color: colors.cameraStage }}>
              {en.food.photo.tag(i.name, Math.round(i.grams))}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
