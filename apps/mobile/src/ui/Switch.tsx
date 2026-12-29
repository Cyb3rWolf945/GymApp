import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, Switch as NativeSwitch } from 'react-native';
import { durationFor, easing, useFeedback, useReducedMotion } from '../motion';
import { mixColors, solidShadow, useTheme } from '../theme';
import { SWITCH, SWITCH_OFF_MIX, switchTravel } from './designLogic';

interface Props {
  value: boolean;
  onValueChange: (next: boolean) => void;
  /** The name a screen reader reads ("Workout reminders"). */
  label: string;
  disabled?: boolean;
}

/** The colours of a switch in the current theme: the track off and on, and the thumb off and on (the thumb always stands out from its track). */
export function useSwitchColors() {
  const { colors, scheme } = useTheme();
  return {
    trackOff: mixColors(colors.background, colors.secondaryLabel, SWITCH_OFF_MIX),
    trackOn: colors.violet,
    thumbOff: scheme === 'dark' ? colors.label : colors.secondaryGroupedBackground,
    thumbOn: colors.onViolet,
  };
}

/**
 * An iOS switch: the native `Switch` on iOS (tinted with the brand colour), and a matching one on Android and the web, 51 × 31 with a round
 * thumb that slides (instantly with reduced motion). A switch with a screen-reader name and the `switch` role.
 */
export function Switch({ value, onValueChange, label, disabled = false }: Props) {
  const c = useSwitchColors();
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const feedback = useFeedback();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) x.setValue(value ? 1 : 0);
    else Animated.timing(x, { toValue: value ? 1 : 0, duration: durationFor('fast', false), easing: easing('standard'), useNativeDriver: false }).start();
  }, [value, reduced, x]);

  if (Platform.OS === 'ios') {
    return (
      <NativeSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: c.trackOff, true: c.trackOn }}
        thumbColor={value ? c.thumbOn : c.thumbOff}
        ios_backgroundColor={c.trackOff}
      />
    );
  }
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [0, switchTravel] });
  const track = x.interpolate({ inputRange: [0, 1], outputRange: [c.trackOff, c.trackOn] });
  const thumb = x.interpolate({ inputRange: [0, 1], outputRange: [c.thumbOff, c.thumbOn] });
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      disabled={disabled}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={() => {
        feedback('switched');
        onValueChange(!value);
      }}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View style={{ width: SWITCH.width, height: SWITCH.height, borderRadius: SWITCH.height / 2, backgroundColor: track, padding: SWITCH.inset, justifyContent: 'center' }}>
        <Animated.View style={[{ width: SWITCH.thumb, height: SWITCH.thumb, borderRadius: SWITCH.thumb / 2, backgroundColor: thumb, transform: [{ translateX }] }, solidShadow(colors.shadow.color, 2)]} />
      </Animated.View>
    </Pressable>
  );
}
