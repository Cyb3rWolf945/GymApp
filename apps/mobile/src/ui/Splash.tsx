import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { en } from '../copy/en';
import { FadeSlideIn } from '../motion';
import { useTheme } from '../theme';
import { motion } from '../theme/tokens';
import { BrandMark } from './BrandMark';
import { Text } from './Text';

/** App-start reference, shared by every gate, so the minimum hold time is measured once from when the app begins. */
const APP_START_MS = Date.now();

/** True once the splash has been on screen for at least the minimum hold time (measured from app start). */
export function useSplashMinDone(): boolean {
  const [done, setDone] = useState(() => Date.now() - APP_START_MS >= motion.splashMinimum);
  useEffect(() => {
    if (done) return;
    const remaining = motion.splashMinimum - (Date.now() - APP_START_MS);
    const t = setTimeout(() => setDone(true), Math.max(0, remaining));
    return () => clearTimeout(t);
  }, [done]);
  return done;
}

/**
 * What shows while the fonts and the session load: the brand on the theme background, never a blank screen. The first
 * screen then fades in over the same background, so it reads as one cross-fade. Reduced motion: no fade.
 */
export function Splash() {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={en.common.loading} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <FadeSlideIn>
        <View style={{ alignItems: 'center', gap: 16 }}>
          <BrandMark size={96} />
          <Text variant="display" tone="accent">Fuelift</Text>
        </View>
      </FadeSlideIn>
    </View>
  );
}
