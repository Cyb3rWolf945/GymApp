import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { stackAnimation, stackScreenOptions, useReducedMotion } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { WorkoutProvider } from '../../src/workout/WorkoutProvider';

export default function AppLayout() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const web = Platform.OS === 'web';
  // One shared config (`src/motion/navigation.ts`): a platform push on a phone, a fade on the web (the screen slides in itself),
  // a short fade with reduced motion. Detail screens opened from a card (recipe, exercise, a past workout) rise like a sheet.
  const sheet = stackAnimation('sheet', reduced, web);
  return (
    <WorkoutProvider>
      <Stack screenOptions={stackScreenOptions({ reduced, web, background: colors.background })}>
        <Stack.Screen name="recipe/[slug]" options={{ animation: sheet }} />
        <Stack.Screen name="exercise/[slug]" options={{ animation: sheet }} />
        <Stack.Screen name="history/[id]" options={{ animation: sheet }} />
        <Stack.Screen name="quick-log" options={{ animation: sheet }} />
      </Stack>
    </WorkoutProvider>
  );
}
