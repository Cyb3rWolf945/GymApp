import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { type MealSlot, MEAL_SLOTS, isValidBarcode, logRow, slotForHour } from '@gymapp/shared';
import { en } from '../../src/copy/en';
import { type BarcodeProduct, addFoodLogs, lookupBarcodeRemote } from '../../src/food/api';
import { useMealLogged } from '../../src/quicklog/mealLogged';
import { BarcodeScanner } from '../../src/food/BarcodeScanner';
import { FocusFade } from '../../src/motion';
import { useTheme } from '../../src/theme';
import { Button, Card, Chip, PageHeader, Screen, Text, TextField } from '../../src/ui';

const f = en.food;
type Phase = { kind: 'scan' } | { kind: 'looking' } | { kind: 'found'; code: string; product: BarcodeProduct } | { kind: 'problem'; message: string; canSearch: boolean };

/** Scan (or type) a barcode, see the product, say how many grams, log it. The numbers come from Open Food Facts through `barcode-lookup`. */
function ScanScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const mealLogged = useMealLogged();
  const [phase, setPhase] = useState<Phase>({ kind: 'scan' });
  const [typed, setTyped] = useState('');
  const [gramsText, setGramsText] = useState('100');
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const look = async (raw: string) => {
    const code = raw.trim();
    if (!isValidBarcode(code)) return setPhase({ kind: 'problem', message: f.scan.invalid, canSearch: false });
    setPhase({ kind: 'looking' });
    const r = await lookupBarcodeRemote(code);
    if (r.status === 'found') {
      setGramsText('100');
      setError(null);
      return setPhase({ kind: 'found', code, product: r.product });
    }
    setPhase({ kind: 'problem', message: r.status === 'not_found' ? f.scan.notFound : r.status === 'invalid' ? f.scan.invalid : f.scan.error, canSearch: r.status === 'not_found' });
  };

  const grams = Number(gramsText.replace(',', '.'));
  const save = async () => {
    if (phase.kind !== 'found') return;
    const p = phase.product;
    const row = logRow({ name: p.brand ? `${p.name} (${p.brand})` : p.name, grams, slot, source: 'barcode', per100: { kcal: p.kcal100, proteinG: p.proteinG100, carbsG: p.carbsG100, fatG: p.fatG100 }, foodRef: phase.code });
    if (!row) return setError(f.gramsError);
    setSaving(true);
    const ids = await addFoodLogs([row]);
    setSaving(false);
    if (!ids) return setError(f.saveError);
    mealLogged(f.logged(row.name), ids);
    router.replace('/food');
  };

  return (
    <Screen variant="reading">
      <PageHeader title={f.scan.title} />
      {phase.kind === 'found' ? (
        <>
          <Card style={{ gap: spacing.xs }}>
            <Text variant="heading">{phase.product.name}</Text>
            {phase.product.brand ? <Text tone="muted">{phase.product.brand}</Text> : null}
            <Text tone="muted">{f.scan.per100(phase.product.kcal100)}</Text>
          </Card>
          <Text variant="bodyStrong">{f.meal}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {MEAL_SLOTS.map((s) => (
              <Chip key={s} label={f.slots[s]} selected={slot === s} onPress={() => setSlot(s)} />
            ))}
          </View>
          <TextField value={gramsText} onChangeText={setGramsText} keyboardType="decimal-pad" accessibilityLabel={f.grams} placeholder={f.grams} style={{ minHeight: 52 }} />
          {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
          <Button label={f.scan.logIt(phase.product.brand ? `${phase.product.name} (${phase.product.brand})` : phase.product.name, Number.isFinite(grams) ? grams : 0)} loading={saving} onPress={() => void save()} />
          <Button label={f.scan.again} variant="ghost" onPress={() => { setPhase({ kind: 'scan' }); setTyped(''); }} />
        </>
      ) : (
        <>
          <Text tone="muted">{Platform.OS === 'web' ? f.scan.bodyWeb : f.scan.body}</Text>
          {phase.kind === 'scan' ? <BarcodeScanner onCode={(code) => void look(code)} /> : null}
          <TextField value={typed} onChangeText={setTyped} keyboardType="number-pad" accessibilityLabel={f.scan.manualLabel} placeholder={f.scan.manualPlaceholder} maxLength={14} style={{ minHeight: 52 }} onSubmitEditing={() => void look(typed)} returnKeyType="search" />
          {phase.kind === 'problem' ? <Text tone="danger" accessibilityRole="alert">{phase.message}</Text> : null}
          {phase.kind === 'looking' ? <Text tone="muted" accessibilityLiveRegion="polite">{f.scan.looking}</Text> : null}
          <Button label={f.scan.look} loading={phase.kind === 'looking'} disabled={typed.trim().length === 0} onPress={() => void look(typed)} />
          {phase.kind === 'problem' && phase.canSearch ? <Button label={f.scan.search} variant="secondary" onPress={() => router.replace('/food')} /> : null}
        </>
      )}
    </Screen>
  );
}

export default function ScanRoute() {
  return (
    <FocusFade>
      <ScanScreen />
    </FocusFade>
  );
}
