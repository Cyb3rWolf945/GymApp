import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fitPhoto, jpegUnderLimit } from '@gymapp/shared';
import { en } from '../copy/en';
import { useReducedMotion } from '../motion';
import { useTheme } from '../theme';
import { Button, Text } from '../ui';
import { ShutterRow, StageNote, Viewfinder } from './CameraStage';

const f = en.food.photo;

/** Draw a picture (a file or a video frame) at the upload size and save it as a JPEG that is small enough. */
function toJpeg(source: CanvasImageSource, width: number, height: number): string | null {
  const size = fitPhoto(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(source, 0, 0, size.width, size.height);
  return jpegUnderLimit((quality) => canvas.toDataURL('image/jpeg', quality));
}

async function fileToJpeg(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  return bitmap ? toJpeg(bitmap, bitmap.width, bitmap.height) : null;
}

type Status = 'starting' | 'live' | 'insecure' | 'denied' | 'none' | 'failed';
type Facing = 'environment' | 'user';

const problemOf = (error: unknown): Status => {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'none';
  return 'failed';
};

/**
 * The camera first: a live viewfinder with a shutter. The gallery (the file picker) is the second option, and the only
 * one when the browser gives us no camera. The stream stops after a picture and whenever the screen is left.
 */
export function PhotoCapture({ onPhoto }: { onPhoto: (base64: string) => void }) {
  const { spacing } = useTheme();
  const reduced = useReducedMotion();
  const input = useRef<HTMLInputElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const flash = useRef(new Animated.Value(0)).current;
  const [status, setStatus] = useState<Status>('starting');
  const [facing, setFacing] = useState<Facing>('environment');
  const [canSwitch, setCanSwitch] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const taken = useRef(false);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
      if (!window.isSecureContext || !media?.getUserMedia) {
        setStatus('insecure');
        return;
      }
      taken.current = false;
      setStatus('starting');
      media.getUserMedia({ video: { facingMode: facing }, audio: false }).then(
        async (next) => {
          // The screen was left while the browser was still asking.
          if (!live) return next.getTracks().forEach((track) => track.stop());
          stream.current = next;
          const el = video.current;
          if (el) {
            el.srcObject = next;
            await el.play().catch(() => undefined);
          }
          if (!live) return;
          setStatus('live');
          const devices = await media.enumerateDevices().catch(() => []);
          if (live) setCanSwitch(devices.filter((d) => d.kind === 'videoinput').length > 1);
        },
        (error: unknown) => live && setStatus(problemOf(error)),
      );
      return () => {
        live = false;
        stop();
      };
    }, [facing, stop]),
  );
  useEffect(() => stop, [stop]);

  const take = () => {
    const el = video.current;
    if (!el || !el.videoWidth || taken.current) return;
    const base64 = toJpeg(el, el.videoWidth, el.videoHeight);
    if (!base64) return setUnreadable(true);
    taken.current = true;
    stop();
    setUnreadable(false);
    if (reduced) return onPhoto(base64);
    Animated.sequence([
      Animated.timing(flash, { toValue: 1, duration: 80, useNativeDriver: false }),
      Animated.timing(flash, { toValue: 0, duration: 160, useNativeDriver: false }),
    ]).start(() => onPhoto(base64));
  };

  const problem =
    status === 'insecure' ? f.cameraInsecure : status === 'denied' ? f.cameraDenied : status === 'none' ? f.cameraNone : status === 'failed' ? f.cameraFailed : null;

  return (
    <View style={{ gap: spacing.sm }}>
      {problem ? (
        <Text tone="muted" accessibilityRole="alert">
          {problem}
        </Text>
      ) : (
        <>
          <Viewfinder flash={flash}>
            <video
              ref={video}
              data-testid="camera-video"
              aria-label={f.cameraLabel}
              autoPlay
              playsInline
              muted
              // The front camera is shown as a mirror, as people expect; the picture itself is not mirrored.
              style={{ width: '100%', height: '100%', objectFit: 'cover', transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
            />
            {status === 'starting' ? <StageNote text={f.starting} /> : null}
          </Viewfinder>
          <ShutterRow disabled={status !== 'live'} onShutter={take} onSwitch={canSwitch ? () => setFacing((v) => (v === 'environment' ? 'user' : 'environment')) : undefined} />
        </>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        data-testid="photo-input"
        aria-label={f.gallery}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setUnreadable(false);
          void fileToJpeg(file).then((b64) => {
            if (!b64) return setUnreadable(true);
            stop();
            onPhoto(b64);
          });
        }}
      />
      <Button label={f.gallery} variant={problem ? 'primary' : 'secondary'} onPress={() => input.current?.click()} />
      {unreadable ? (
        <Text tone="danger" accessibilityRole="alert">
          {f.unreadable}
        </Text>
      ) : null}
    </View>
  );
}
