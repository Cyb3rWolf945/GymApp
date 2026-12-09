import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { type EditableRecipe, type IngredientFacts, replacementOptions, swapDelta } from '@gymapp/shared';
import { useAuth } from '../auth/AuthProvider';
import { en } from '../copy/en';
import type { PlanData } from '../home/usePlanData';
import { useTheme } from '../theme';
import { BottomSheet, Button, InlineSkeleton, ListItem, SearchField, Text, useToast } from '../ui';
import { deleteIngredientEdit, fetchEditableRecipes, fetchIngredientFacts, saveIngredientEdit } from './api';

const s = en.nutrition.ingredients;

export interface IngredientTarget {
  dayIndex: number;
  mealIndex: number;
  /** The library recipe behind the meal (not an edited copy). */
  recipeSlug: string;
  name: string;
}

/**
 * "Edit ingredients" for one meal: pick an ingredient of the recipe, then a replacement that fits the person's diet and allergens. The
 * replacement keeps the grams, the meal's calories and macros move by the difference (shown before saving), and the toast has Undo.
 */
export function IngredientsSheet({ target, data, onClose, onChanged }: { target: IngredientTarget | null; data: PlanData; onClose: () => void; onChanged: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const { spacing } = useTheme();
  const [recipe, setRecipe] = useState<EditableRecipe | null>(null);
  const [facts, setFacts] = useState<IngredientFacts[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!target) return;
    let active = true;
    setRecipe(null);
    setFacts(null);
    setError(null);
    setFrom(null);
    setQuery('');
    Promise.all([fetchEditableRecipes([target.recipeSlug]), fetchIngredientFacts()]).then(
      ([r, f]) => {
        if (!active) return;
        setRecipe(r.get(target.recipeSlug) ?? null);
        setFacts(f);
        if (!r.get(target.recipeSlug)) setError(s.loadError);
      },
      () => active && setError(s.loadError),
    );
    return () => {
      active = false;
    };
  }, [target]);

  const byName = useMemo(() => new Map((facts ?? []).map((f) => [f.name.toLowerCase(), f])), [facts]);
  const options = useMemo(
    () => (recipe && facts && from ? replacementOptions(facts, recipe.ingredients.map((i) => i.name), data.mealProfile, query) : []),
    [recipe, facts, from, data.mealProfile, query],
  );
  const fromRow = recipe?.ingredients.find((i) => i.name === from);

  const choose = async (to: IngredientFacts) => {
    if (!user || !target || !from) return;
    setBusy(true);
    const id = await saveIngredientEdit(user.id, data.nutritionJobId, target.dayIndex, target.mealIndex, target.recipeSlug, from, to.name);
    setBusy(false);
    if (!id) return setError(s.saveError);
    onChanged();
    onClose();
    toast.show(s.done(from, to.name), 'success', {
      action: { label: s.undo, onPress: () => void deleteIngredientEdit(id).then((ok) => ok && onChanged()) },
    });
  };

  return (
    <BottomSheet visible={!!target} onClose={onClose} title={target ? s.title(target.name) : undefined} closeLabel={en.common.close} tall>
      <View style={{ gap: spacing.sm }}>
        <Text tone="muted">{from ? s.pickReplacement(from) : s.pickIngredient}</Text>
        {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
        {!recipe && !error ? <InlineSkeleton lines={4} label={en.common.loading} /> : null}
        {recipe && !from
          ? recipe.ingredients.map((i) => <ListItem key={i.name} title={i.name} subtitle={s.grams(Math.round(i.grams / recipe.servings))} trailing={<Text tone="accent">{s.swap}</Text>} onPress={() => { setFrom(i.name); setQuery(''); }} />)
          : null}
        {recipe && from ? (
          <>
            <SearchField value={query} onChangeText={setQuery} placeholder={s.search} accessibilityLabel={s.search} maxLength={40} />
            {options.length === 0 ? <Text tone="muted">{s.none}</Text> : null}
            {options.map((o) => {
              const f = byName.get(from.toLowerCase());
              const d = f && fromRow ? swapDelta(fromRow.grams, recipe.servings, f, o) : null;
              return (
                <ListItem
                  key={o.name}
                  title={o.name}
                  subtitle={d ? s.delta(Math.round(d.kcal), Math.round(d.protein_g)) : undefined}
                  onPress={() => void choose(o)}
                  trailing={busy ? undefined : <Text tone="accent">{s.use}</Text>}
                />
              );
            })}
            <Button label={s.back} variant="ghost" onPress={() => setFrom(null)} />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}
