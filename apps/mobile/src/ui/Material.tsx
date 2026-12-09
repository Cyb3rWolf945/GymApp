import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { type MaterialThickness, useTheme } from '../theme';

interface Props {
  thickness?: MaterialThickness;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  children?: ReactNode;
}

/** The `backdrop-filter` style of a material on the web (null on phones, which blur with a `BlurView` layer instead). */
export function webBlurStyle(blur: number): object | null {
  return Platform.OS === 'web' ? { backdropFilter: `blur(${blur}px) saturate(180%)`, WebkitBackdropFilter: `blur(${blur}px) saturate(180%)` } : null;
}

/** The two layers of a material (blur, then tint), to put first inside a surface that has its own layout (a sheet). */
export function MaterialLayers({ thickness = 'regular' }: { thickness?: MaterialThickness }) {
  const { materials, scheme } = useTheme();
  const m = materials[thickness];
  const tint = scheme === 'dark' ? 'systemMaterialDark' : 'systemMaterialLight';
  return (
    <>
      {Platform.OS === 'web' ? null : <BlurView pointerEvents="none" intensity={m.intensity} tint={tint} style={StyleSheet.absoluteFill} />}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: m.background }]} />
    </>
  );
}

/**
 * A translucent, blurred surface for bars and sheets (iOS "material"). The web uses `backdrop-filter`; phones use `expo-blur`
 * (a translucent tint where the platform cannot blur). The tint sits on its own layer, so content keeps full strength. Put the
 * corner radius and border on `style`; the material clips to it.
 */
export function Material({ thickness = 'regular', style, pointerEvents, children }: Props) {
  const { materials } = useTheme();
  return (
    <View pointerEvents={pointerEvents} style={[{ overflow: 'hidden' }, webBlurStyle(materials[thickness].blur), style]}>
      <MaterialLayers thickness={thickness} />
      {children}
    </View>
  );
}
