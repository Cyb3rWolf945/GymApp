import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import {
  type AddCheck,
  type FoodPreference,
  type PreferenceKind,
  PREFERENCE_KINDS,
  checkAddPreference,
  cleanPreference,
  suggestIngredients,
} from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { en } from '../copy/en';
import { useTheme } from '../theme';
import { Button, Card, Chip, ListItem, Text, TextField, useToast } from '../ui';
import {
  addFoodPreference,
  deleteFoodPreference,
  fetchFoodPreferences,
  fetchIngredientNames,
} from './api';

const f = en.nutrition.prefs;
const MESSAGES: Record<Exclude<AddCheck, 'ok'>, string> = {
  empty: f.empty,
  duplicate: f.duplicate,
  full: f.full,
};

/** Nutrition: foods the user likes, foods to avoid and favourite meals. New meal ideas follow them; allergies and diet always come first. */
export function FoodPreferences({ onChange }: { onChange: () => void }) {
  const { user } = useAuth();
  const { spacing } = useTheme();
  const toast = useToast();
  const [list, setList] = useState<FoodPreference[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [kind, setKind] = useState<PreferenceKind>('like');
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  // Foods being saved right now: a second add of the same food must say "already on your list" even before the first save is back.
  const pending = useRef<FoodPreference[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void fetchFoodPreferences(user.id).then((l) => active && setList(l));
    void fetchIngredientNames().then((n) => active && setNames(n));
    return () => {
      active = false;
    };
  }, [user]);

  const add = async (raw: string) => {
    if (!user) return;
    const check = checkAddPreference([...list, ...pending.current], kind, raw);
    if (check !== 'ok') return setMessage(MESSAGES[check]);
    const name = cleanPreference(raw)!;
    const saving: FoodPreference = { kind, name };
    pending.current = [...pending.current, saving];
    setMessage(null);
    const row = await addFoodPreference(user.id, kind, name);
    pending.current = pending.current.filter((p) => p !== saving);
    if (!row) return setMessage(f.saveError);
    setList((l) => [...l, row]);
    // Keep what was typed in the meantime.
    setText((t) => (t === raw ? '' : t));
    toast.show(f.added(name), 'success');
    onChange();
  };
  const remove = async (p: FoodPreference) => {
    if (!p.id || !(await deleteFoodPreference(p.id))) return setMessage(f.saveError);
    setList((l) => l.filter((x) => x.id !== p.id));
    onChange();
  };

  const suggestions = kind === 'favourite' ? [] : suggestIngredients(text, names);
  return (
    <Card style={{ gap: spacing.sm }} testID="food-preferences">
      <Text variant="heading">{f.title}</Text>
      <Text tone="muted">{f.body}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {PREFERENCE_KINDS.map((k) => (
          <Chip key={k} label={f.kinds[k]} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </View>
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={f.placeholder[kind]}
        accessibilityLabel={f.fieldLabel}
        maxLength={40}
        onSubmitEditing={() => void add(text)}
        returnKeyType="done"
      />
      {suggestions.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {suggestions.map((s) => (
            <Chip key={s} label={s} onPress={() => void add(s)} />
          ))}
        </View>
      ) : null}
      {message ? (
        <Text tone="danger" accessibilityRole="alert">
          {message}
        </Text>
      ) : null}
      <Button label={f.add} onPress={() => void add(text)} />
      {PREFERENCE_KINDS.map((k) => {
        const rows = list.filter((p) => p.kind === k);
        return rows.length > 0 ? (
          <View key={k} style={{ gap: spacing.xs }} testID={`prefs-${k}`}>
            <Text variant="bodyStrong">{f.groups[k]}</Text>
            {rows.map((p) => (
              <ListItem
                key={p.id ?? p.name}
                title={p.name}
                trailingAction={{ label: f.remove(p.name), onPress: () => void remove(p) }}
              />
            ))}
          </View>
        ) : null;
      })}
    </Card>
  );
}
