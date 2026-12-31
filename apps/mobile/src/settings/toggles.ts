import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export type ToggleKey = 'workoutReminder' | 'mealReminders' | 'weeklyCheckin' | 'haptics' | 'sounds';
export type Toggles = Record<ToggleKey, boolean>;

const KEY = 'fuelift.settings.toggles';
const DEFAULTS: Toggles = { workoutReminder: true, mealReminders: true, weeklyCheckin: false, haptics: true, sounds: true };
let current: Toggles = { ...DEFAULTS };
let hydrated = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

function hydrate() {
  if (hydrated) return;
  hydrated = true;
  void AsyncStorage.getItem(KEY).then((raw) => {
    if (!raw) return;
    try {
      current = { ...current, ...(JSON.parse(raw) as Partial<Toggles>) };
      emit();
    } catch {
      // A corrupt preference falls back to the defaults.
    }
  });
}
hydrate();

/** Haptics and sounds are read at the moment of the tap, so the toggle works without re-rendering the whole tree. */
export function readToggles(): Toggles {
  return current;
}

export function setToggle(key: ToggleKey, value: boolean): void {
  current = { ...current, [key]: value };
  void AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => undefined);
  emit();
}

export function useToggles(): { toggles: Toggles; toggle: (key: ToggleKey, value: boolean) => void } {
  const [toggles, setTogglesState] = useState(current);
  useEffect(() => {
    const on = () => setTogglesState(current);
    listeners.add(on);
    setTogglesState(current);
    return () => {
      listeners.delete(on);
    };
  }, []);
  return { toggles, toggle: setToggle };
}
