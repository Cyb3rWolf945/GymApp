import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  type CatalogHit, type ConfirmItem, type MealSlot, MEAL_SLOTS, dishOf, type PortionSize, PORTION_SIZES, resizePlate, addFood, attachFood, canLogMeal, confirmTotals, mealRows, removeItem, setGrams, slotForHour, toConfirmItems, unmatchedCount,
} from '@gymapp/shared';
import { en } from '../../src/copy/en';
import { type IngredientHit, addFoodLogs, scanPhotoRemote, searchIngredients } from '../../src/food/api';
import { useMealLogged } from '../../src/quicklog/mealLogged';
import { PhotoCapture } from '../../src/food/PhotoCapture';
import { ScanPlate } from '../../src/food/ScanPlate';
import { FocusFade } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { Button, Card, Chip, ListItem, PageHeader, Screen, Text, TextField } from '../../src/ui';

const f = en.food;
const p = f.photo;
type Phase = { kind: 'capture' } | { kind: 'reading' } | { kind: 'confirm' } | { kind: 'problem'; message: string };

/** A search box over the catalogue: type, pick a food. Used to match an item the photo could not name, and to add a food by hand. */
function FoodSearch({ label, placeholder, onPick }: { label: string; placeholder: string; onPick: (hit: CatalogHit) => void }) {
  const { spacing } = useTheme();
  const [text, setText] = useState('');
  const [hits, setHits] = useState<IngredientHit[]>([]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => void searchIngredients(text).then((h) => live && setHits(h), () => live && setHits([])), 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [text]);
  return (
    <View style={{ gap: spacing.xs }}>
      <TextField value={text} onChangeText={setText} accessibilityLabel={label} placeholder={placeholder} style={{ minHeight: 52 }} />
      {hits.slice(0, 6).map((h) => (
        <ListItem
          key={h.id}
          title={h.name}
          subtitle={`${Math.round(h.per100.kcal)} kcal per 100 g`}
          onPress={() => {
            onPick({ id: h.id, name: h.name, per100: h.per100 });
            setText('');
            setHits([]);
          }}
        />
      ))}
    </View>
  );
}

/** A photo of a meal: we list the foods, you check the grams (and fix, remove or add foods), then log it. Calories come from our catalogue, never from the model. */
function PhotoScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const mealLogged = useMealLogged();
  const [phase, setPhase] = useState<Phase>({ kind: 'capture' });
  const [items, setItems] = useState<ConfirmItem[]>([]);
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()));
  const [saving, setSaving] = useState(false);
  const [size, setSize] = useState<PortionSize>('regular');
  const [error, setError] = useState<string | null>(null);

  const read = async (base64: string) => {
    setPhase({ kind: 'reading' });
    const r = await scanPhotoRemote(base64);
    if (r.status === 'ok') {
      const list = toConfirmItems(r.items);
      if (list.length === 0) return setPhase({ kind: 'problem', message: p.noneFound });
      setItems(list);
      setSize('regular');
      setError(null);
      return setPhase({ kind: 'confirm' });
    }
    const fallback = r.status === 'no_plan' ? p.noPlan : r.status === 'limit' ? p.limit : p.error;
    setPhase({ kind: 'problem', message: r.message ?? fallback });
  };

  const totals = confirmTotals(items);
  const rows = mealRows(items, slot);
  const save = async () => {
    if (!rows) return setError(p.needsFood);
    setSaving(true);
    const ids = await addFoodLogs(rows);
    setSaving(false);
    if (!ids) return setError(f.saveError);
    mealLogged(p.loggedMeal(rows.length), ids);
    router.replace('/food');
  };

  return (
    <Screen variant="reading">
      <PageHeader title={p.title} />
      <Text variant="small" tone="muted">{p.disclaimer}</Text>
      {phase.kind === 'capture' || phase.kind === 'problem' ? (
        <>
          <Text tone="muted">{Platform.OS === 'web' ? p.bodyWeb : p.body}</Text>
          <PhotoCapture onPhoto={(b64) => void read(b64)} />
          {phase.kind === 'problem' ? <Text tone="danger" accessibilityRole="alert">{phase.message}</Text> : null}
          {phase.kind === 'problem' ? <Button label={f.add} variant="secondary" onPress={() => router.replace('/food')} /> : null}
        </>
      ) : null}
      {phase.kind === 'reading' ? <Text tone="muted" accessibilityLiveRegion="polite">{p.reading}</Text> : null}
      {phase.kind === 'confirm' ? (
        <>
          <Text variant="heading">{p.detected}</Text>
          <ScanPlate dish={dishOf(items.map((i) => i.name).join(' '), slot)} items={items} />
          <View accessibilityLabel={p.portion} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' }}>
            {(Object.keys(PORTION_SIZES) as PortionSize[]).map((k) => (
              <Chip key={k} label={p.sizes[k]} selected={size === k} onPress={() => { setItems((l) => resizePlate(l, size, k)); setSize(k); }} />
            ))}
          </View>
          {items.map((i) => (
            <Card key={i.key} style={{ gap: spacing.sm }} testID="scan-item">
              <Text variant="bodyStrong">{i.name}</Text>
              {i.match ? null : <Text tone="muted">{p.notMatched(i.name)}</Text>}
              {i.confidence === 'low' ? <Text variant="small" tone="muted">{p.lowConfidence}</Text> : null}
              {i.match ? (
                <TextField
                  value={String(i.grams)}
                  onChangeText={(t) => setItems((l) => setGrams(l, i.key, Number(t.replace(',', '.'))))}
                  keyboardType="decimal-pad"
                  accessibilityLabel={p.gramsFor(i.name)}
                  style={{ minHeight: 52 }}
                />
              ) : (
                <FoodSearch label={p.searchFor(i.name)} placeholder={p.addPlaceholder} onPick={(hit) => setItems((l) => attachFood(l, i.key, hit))} />
              )}
              <Button label={p.remove(i.name)} variant="ghost" onPress={() => setItems((l) => removeItem(l, i.key))} />
            </Card>
          ))}
          <FoodSearch label={p.addLabel} placeholder={p.addPlaceholder} onPick={(hit) => setItems((l) => addFood(l, hit))} />
          <Text variant="bodyStrong">{f.meal}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {MEAL_SLOTS.map((s) => (
              <Chip key={s} label={f.slots[s]} selected={slot === s} onPress={() => setSlot(s)} />
            ))}
          </View>
          <Text variant="heading" testID="photo-total">{p.total(totals.kcal)}</Text>
          {unmatchedCount(items) > 0 ? <Text tone="muted">{p.needsFood}</Text> : null}
          {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
          <Button label={p.logMeal} loading={saving} disabled={!canLogMeal(items)} onPress={() => void save()} />
          <Button label={p.again} variant="ghost" onPress={() => { setItems([]); setPhase({ kind: 'capture' }); }} />
        </>
      ) : null}
    </Screen>
  );
}

export default function ScanPhotoRoute() {
  return (
    <FocusFade>
      <PhotoScreen />
    </FocusFade>
  );
}
