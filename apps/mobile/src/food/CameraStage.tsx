import type { ReactNode } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { DEPTH, solidShadow } from '../theme/tokens';
import { Icon, Text } from '../ui';

const f = en.food.photo;
const HEIGHT = 360;

/** The dark stage the live picture sits in, on the phone and on the web. `flash` whitens it for a moment on capture. */
export function Viewfinder({ children, flash }: { children: ReactNode; flash?: Animated.Value }) {
  const { colors, radius } = useTheme();
  return (
    <View testID="camera-stage" style={{ height: HEIGHT, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.cameraStage }}>
      {children}
      {flash ? (
        <Animated.View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.cameraStageInk, opacity: flash }} />
      ) : null}
    </View>
  );
}

/** What the viewfinder says while the camera starts. */
export function StageNote({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.cameraStageInk }}>{text}</Text>
    </View>
  );
}

/** The big round shutter, with the front/back switch beside it when the device has both. */
export function ShutterRow({ disabled, onShutter, onSwitch }: { disabled?: boolean; onShutter: () => void; onSwitch?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
      {onSwitch ? <View style={{ width: 48 }} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={f.take}
        accessibilityState={{ disabled: Boolean(disabled) }}
        disabled={disabled}
        onPress={onShutter}
        style={({ pressed }) => [
          { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.violetShadow, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...solidShadow(colors.cardShadow, DEPTH.button) },
          { opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
        ]}
      >
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.lime }} />
      </Pressable>
      {onSwitch ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={f.switchCamera}
          onPress={onSwitch}
          style={({ pressed }) => [{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.violetTint, alignItems: 'center', justifyContent: 'center' }, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name="camera-reverse-outline" size={24} color={colors.violetText} />
        </Pressable>
      ) : null}
    </View>
  );
}
