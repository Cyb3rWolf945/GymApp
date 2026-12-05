import { useRef, useState } from 'react';
import { View } from 'react-native';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';

const MAX_SIDE = 1280;
const MAX_BASE64_CHARS = 1_900_000; // about 1.4 MB decoded: under the 1.5 MB the function accepts

/** Draw the picture at most 1280 px on its long side and save it as a JPEG, lowering the quality until it is small enough. */
async function shrink(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8, 0.6, 0.4]) {
    const url = canvas.toDataURL('image/jpeg', quality);
    const base64 = url.slice(url.indexOf(',') + 1);
    if (base64.length <= MAX_BASE64_CHARS) return base64;
  }
  return null;
}

/** On the web there is no live camera: choose a photo (on a phone the browser offers the camera), and it is shrunk before it goes anywhere. */
export function PhotoCapture({ onPhoto }: { onPhoto: (base64: string) => void }) {
  const { spacing } = useTheme();
  const input = useRef<HTMLInputElement | null>(null);
  const [problem, setProblem] = useState(false);
  const f = en.food.photo;
  return (
    <View style={{ gap: spacing.sm }}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        data-testid="photo-input"
        aria-label={f.choose}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setProblem(false);
          void shrink(file).then((b64) => (b64 ? onPhoto(b64) : setProblem(true)));
        }}
      />
      <Button label={f.choose} onPress={() => input.current?.click()} />
      {problem ? (
        <Text tone="danger" accessibilityRole="alert">
          {f.unreadable}
        </Text>
      ) : null}
    </View>
  );
}
