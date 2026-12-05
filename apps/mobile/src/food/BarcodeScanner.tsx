import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { isValidBarcode } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';

/**
 * The phone camera, looking for an EAN-8, EAN-13 or UPC-A barcode. It reports a valid code once and then stops looking,
 * so one scan is one lookup. Without the camera permission it says so and leaves the typed entry on the screen.
 */
export function BarcodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const { colors, radius, spacing } = useTheme();
  const [permission, request] = useCameraPermissions();
  const done = useRef(false);
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void request();
  }, [permission, request]);

  if (!permission) return null;
  if (!permission.granted) {
    return (
      <View style={{ gap: spacing.sm }}>
        <Text tone="muted">{en.food.scan.noCamera}</Text>
        {permission.canAskAgain ? <Button label={en.food.scan.allowCamera} variant="secondary" onPress={() => void request()} /> : null}
      </View>
    );
  }
  return (
    <View style={{ borderRadius: radius.lg, overflow: 'hidden', height: 260, backgroundColor: colors.surfaceAlt }} accessibilityLabel={en.food.scan.cameraLabel}>
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
        onBarcodeScanned={({ data }) => {
          if (done.current || !isValidBarcode(data)) return;
          done.current = true;
          onCode(data);
        }}
      />
    </View>
  );
}
