import { useRef, useState } from 'react';
import { View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';

/**
 * The phone camera for a photo of a meal. One tap takes the picture (compressed, so it stays well under 1.5 MB) and hands it over as
 * base64. Without the camera permission it says so; the barcode and manual paths are still there.
 */
export function PhotoCapture({ onPhoto }: { onPhoto: (base64: string) => void }) {
  const { colors, radius, spacing } = useTheme();
  const [permission, request] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const f = en.food.photo;

  if (!permission) return null;
  if (!permission.granted) {
    return (
      <View style={{ gap: spacing.sm }}>
        <Text tone="muted">{en.food.scan.noCamera}</Text>
        {permission.canAskAgain ? (
          <Button
            label={en.food.scan.allowCamera}
            variant="secondary"
            onPress={() => void request()}
          />
        ) : null}
      </View>
    );
  }
  const take = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      const shot = await camera.current.takePictureAsync({
        quality: 0.4,
        base64: true,
        skipProcessing: true,
      });
      if (shot?.base64) onPhoto(shot.base64);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={{
          borderRadius: radius.lg,
          overflow: 'hidden',
          height: 320,
          backgroundColor: colors.surfaceAlt,
        }}
        accessibilityLabel={f.cameraLabel}
      >
        <CameraView ref={camera} style={{ flex: 1 }} facing="back" />
      </View>
      <Button label={f.take} loading={busy} onPress={() => void take()} />
    </View>
  );
}
