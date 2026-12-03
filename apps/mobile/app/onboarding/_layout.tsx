import { Stack } from 'expo-router';
import { stackScreenOptions, useReducedMotion } from '../../src/motion';
import { useTheme } from '../../src/theme';

/**
 * Steps animate themselves (`[step].tsx`: slide and fade in the direction you are going), which works the same on iOS,
 * Android and the web. The step to "Building your plan…" cross-fades on the phone; on the web that screen fades itself in.
 */
export default function OnboardingLayout() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return (
    <Stack screenOptions={stackScreenOptions({ reduced, web: false, background: colors.background, kind: 'none' })}>
      <Stack.Screen name="generating" options={{ animation: 'fade' }} />
    </Stack>
  );
}
