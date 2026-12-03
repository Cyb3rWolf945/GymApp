import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { stackScreenOptions, useReducedMotion } from '../../src/motion';
import { useTheme } from '../../src/theme';

export default function AuthLayout() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  return <Stack screenOptions={stackScreenOptions({ reduced, web: Platform.OS === 'web', background: colors.background })} />;
}
