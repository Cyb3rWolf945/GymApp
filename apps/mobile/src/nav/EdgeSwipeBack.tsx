import { useRef } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { EDGE_SWIPE, edgeSwipeBack } from './iosNavLogic';

type TouchLike = { pageX: number; pageY: number };
const point = (e: { nativeEvent: { touches?: ArrayLike<TouchLike>; changedTouches?: ArrayLike<TouchLike> } }, ended: boolean): TouchLike | null =>
  (ended ? e.nativeEvent.changedTouches?.[0] : e.nativeEvent.touches?.[0]) ?? null;

/**
 * Swipe from the left edge to go back, on the web (touch screens). A narrow strip along the left edge reads the touch; vertical
 * scrolling there still works (`touch-action: pan-y`). On iOS the native stack has the same gesture, and Android has the system back
 * gesture, so this renders nothing there. It never replaces the Back button.
 */
export function EdgeSwipeBack() {
  const router = useRouter();
  const start = useRef<TouchLike | null>(null);
  if (Platform.OS !== 'web') return null;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View
      testID="edge-swipe-back"
      onTouchStart={(e) => (start.current = point(e, false))}
      onTouchEnd={(e) => {
        const from = start.current;
        const to = point(e, true);
        start.current = null;
        if (from && to && edgeSwipeBack(from.pageX, to.pageX - from.pageX, to.pageY - from.pageY)) goBack();
      }}
      style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: EDGE_SWIPE.edge, zIndex: 5, touchAction: 'pan-y' } as object}
    />
  );
}
