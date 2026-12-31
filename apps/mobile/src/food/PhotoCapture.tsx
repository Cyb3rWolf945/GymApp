import { useRef, useState } from 'react';
import { View } from 'react-native';
import { CameraView, type CameraType, useCameraPermissions } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { fitPhoto, PHOTO_MAX_BASE64_CHARS, PHOTO_QUALITIES } from '@gymapp/shared';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';
import { ShutterRow, Viewfinder } from './CameraStage';

/** A picture from the gallery, at the upload size and small enough to send; null when it can't be read. */
async function galleryJpeg(asset: { uri: string; width: number; height: number }): Promise<string | null> {
  const size = fitPhoto(asset.width, asset.height);
  const image = await ImageManipulator.manipulate(asset.uri).resize(size).renderAsync();
  for (const compress of PHOTO_QUALITIES) {
    const saved = await image.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
    if (saved.base64 && saved.base64.length <= PHOTO_MAX_BASE64_CHARS) return saved.base64;
  }
  return null;
}

/**
 * The phone camera for a photo of a meal. One tap takes the picture (compressed, so it stays well under 1.5 MB) and hands it over as
 * base64. The gallery is the second option, and still works without the camera permission.
 */
export function PhotoCapture({ onPhoto }: { onPhoto: (base64: string) => void }) {
  const { spacing } = useTheme();
  const [permission, request] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<CameraType>('back');
  const [unreadable, setUnreadable] = useState(false);
  const f = en.food.photo;

  const take = async () => {
    if (busy || !camera.current) return;
    setBusy(true);
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.4, base64: true, skipProcessing: true });
      if (shot?.base64) onPhoto(shot.base64);
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    setUnreadable(false);
    try {
      const result = await launchImageLibraryAsync({ quality: 1 });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      const base64 = await galleryJpeg(asset);
      if (base64) onPhoto(base64);
      else setUnreadable(true);
    } catch {
      setUnreadable(true);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      {!permission ? null : permission.granted ? (
        <>
          <Viewfinder>
            <View style={{ flex: 1 }} accessibilityLabel={f.cameraLabel}>
              <CameraView ref={camera} style={{ flex: 1 }} facing={facing} />
            </View>
          </Viewfinder>
          <ShutterRow disabled={busy} onShutter={() => void take()} onSwitch={() => setFacing((v) => (v === 'back' ? 'front' : 'back'))} />
        </>
      ) : (
        <>
          <Text tone="muted">{en.food.scan.noCamera}</Text>
          {permission.canAskAgain ? <Button label={en.food.scan.allowCamera} variant="secondary" onPress={() => void request()} /> : null}
        </>
      )}
      <Button label={f.gallery} variant="secondary" onPress={() => void pick()} />
      {unreadable ? (
        <Text tone="danger" accessibilityRole="alert">
          {f.unreadable}
        </Text>
      ) : null}
    </View>
  );
}
