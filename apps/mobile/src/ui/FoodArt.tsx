import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { type Dish, dishOf, type MealKind, plateShapes } from '@gymapp/shared';

/** A flat top-down plate. */
export function Plate({ dish, size }: { dish: Dish; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" aria-hidden>
      {plateShapes(dish).map((s, i) => (
        <Path key={i} d={s.d} fill={s.fill} stroke={s.stroke ?? 'none'} strokeWidth={s.width ?? 0} strokeLinecap="round" strokeLinejoin="round" opacity={s.opacity ?? 1} transform={s.rotate ? `rotate(${s.rotate.join(' ')})` : undefined} />
      ))}
    </Svg>
  );
}

/**
 * The picture of a meal until there are photos: the plate of its dish (by name, else by the meal it is). Decoration, hidden
 * from screen readers (the meal's name is always next to it).
 */
export function FoodArt({ kind, name = '', size = 48 }: { kind: MealKind; name?: string; size?: number }) {
  return (
    <View testID="food-art" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Plate dish={dishOf(name, kind)} size={size} />
    </View>
  );
}
