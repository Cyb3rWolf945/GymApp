import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { DEPTH, fonts, solidShadow } from '../../src/theme/tokens';
import { Button, Card, Chip, Icon, ListItem, PageHeader, Screen, Text, TextField } from '../../src/ui';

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

/** The floating close button of the camera stage: always there, so the screen can be left from any phase. */
function CloseButton({ onPress, top, left }: { onPress: () => void; top: number; left: number }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.close}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [{ position: 'absolute', top, left, zIndex: 3, width: 44, height: 44, borderRadius: 14, backgroundColor: colors.cameraStageInk, alignItems: 'center', justifyContent: 'center', ...solidShadow(colors.cameraStageShade, DEPTH.button) }, { opacity: pressed ? 0.85 : 1 }]}
    >
      <Icon name="close" size={20} color={colors.cameraStage} />
    </Pressable>
  );
}

/** A photo of a meal: we list the foods, you check the grams (and fix, remove or add foods), then log it. Calories come from our catalogue, never from the model. */
function PhotoScreen() {
  const { colors, spacing } = useTheme();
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

  const close = () => router.back();
  const insets = useSafeAreaInsets();

  if (phase.kind === 'confirm') {
    const first = items[0];
    const title = first ? first.name : f.slots[slot];
    const low = items.some((i) => i.confidence === 'low');
    const kcal = Math.round(totals.kcal);
    const protein = Math.round(totals.proteinG);
    const carbs = Math.round(totals.carbsG);
    const tiles = [
      { key: 'kcal', value: String(kcal), label: p.kcal, bg: colors.coralTint, fg: colors.onCoralTint },
      { key: 'protein', value: `${protein} g`, label: p.protein, bg: colors.violetTint, fg: colors.violetText },
      { key: 'carbs', value: `${carbs} g`, label: p.carbs, bg: colors.sunTint, fg: colors.onSun },
    ];
    return (
      <Screen variant="reading" topColor={colors.cameraStage} style={{ padding: 0, maxWidth: undefined, gap: 0 }}>
        <View style={{ width: '100%', backgroundColor: colors.cameraStage, overflow: 'hidden' }}>
          <View style={{ paddingTop: Math.max(insets.top - 38, 0), alignItems: 'center', backgroundColor: colors.cameraStage }}>
            <CloseButton onPress={close} top={Math.max(insets.top, 38) + 12} left={16} />
            <Text style={{ position: 'absolute', top: Math.max(insets.top, 38) + 22, left: 0, right: 0, textAlign: 'center', color: colors.cameraStageInk, fontFamily: fonts.title, fontSize: 15 }}>
              {p.point}
            </Text>
            <ScanPlate dish={dishOf(items.map((i) => i.name).join(' '), slot)} items={items} />
          </View>
        </View>
        <View style={{ marginTop: -24, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: colors.page, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 30, gap: spacing.md }}>
          <View aria-hidden style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.violetShadow }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.label, fontSize: 13, color: colors.success }}>{p.looksLike}</Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.title, fontSize: 22, color: colors.ink }}>{title}</Text>
            </View>
            <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.tealTint }}>
              <Text style={{ fontFamily: fonts.title, fontSize: 13, color: colors.success }}>{low ? p.checkOne : p.goodMatch}</Text>
            </View>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={p.portion} style={{ flexDirection: 'row', gap: spacing.sm }}>
            {(Object.keys(PORTION_SIZES) as PortionSize[]).map((k) => {
              const on = size === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={p.sizes[k]}
                  onPress={() => { setItems((l) => resizePlate(l, size, k)); setSize(k); }}
                  style={({ pressed }) => [{ flex: 1, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.teal : colors.card, ...solidShadow(on ? colors.tealDeep : colors.cardShadow, DEPTH.button) }, { opacity: pressed ? 0.85 : 1 }]}
                >
                  <Text style={{ fontFamily: fonts.title, fontSize: 14, color: on ? colors.onTeal : colors.ink }}>{p.sizes[k]}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {tiles.map((t) => (
              <View key={t.key} style={{ flex: 1, borderRadius: 16, padding: spacing.sm, alignItems: 'center', backgroundColor: t.bg }}>
                <Text style={{ fontFamily: fonts.title, fontSize: 18, color: colors.ink }}>{t.value}</Text>
                <Text style={{ fontFamily: fonts.label, fontSize: 11, color: t.fg }}>{t.label}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={p.notThis}
              onPress={() => { setItems([]); setError(null); setPhase({ kind: 'capture' }); }}
              style={({ pressed }) => [{ height: 56, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint, ...solidShadow(colors.violetShadow, DEPTH.button) }, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={{ fontFamily: fonts.title, fontSize: 15, color: colors.violetText }}>{p.notThis}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={p.addTo(f.slots[slot])}
              accessibilityState={{ disabled: !canLogMeal(items) || saving }}
              disabled={!canLogMeal(items) || saving}
              onPress={() => void save()}
              style={({ pressed }) => [{ flex: 1, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime, ...solidShadow(colors.limeShadow, DEPTH.card) }, { opacity: pressed ? 0.85 : !canLogMeal(items) || saving ? 0.6 : 1 }]}
            >
              <Text style={{ fontFamily: fonts.title, fontSize: 17, color: colors.onAccent }}>{p.addTo(f.slots[slot])}</Text>
            </Pressable>
          </View>
          <Text variant="small" tone="muted">{p.disclaimer}</Text>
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
        </View>
      </Screen>
    );
  }

  return (
    <Screen variant="reading">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={p.close}
        onPress={close}
        hitSlop={8}
        style={({ pressed }) => [{ alignSelf: 'flex-start', width: 44, height: 44, borderRadius: 14, backgroundColor: colors.cameraStageInk, alignItems: 'center', justifyContent: 'center', ...solidShadow(colors.cameraStageShade, DEPTH.button) }, { opacity: pressed ? 0.85 : 1 }]}
      >
        <Icon name="close" size={20} color={colors.cameraStage} />
      </Pressable>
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
