import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import {
  NutritionPlanSchema, type DayTypeFilter, filterWeekdaysByDayType, baseSlug, mealKind, WEEKDAYS, WEEKDAY_LABELS, WorkoutPlanSchema, type MealOption, nutritionDayTotals, trainingWeekdays, usedStarterPlan } from '@gymapp/shared';
import { useAuth } from '../../../src/auth/AuthProvider';
import { FocusFade } from '../../../src/motion';
import { en } from '../../../src/copy/en';
import { PlanGate } from '../../../src/home/PlanGate';
import { type PlanData, usePlanData } from '../../../src/home/usePlanData';
import { fetchAccess, recordMealSwapOrQueue, requestMealDraft } from '../../../src/plan/api';
import { FoodPreferences } from '../../../src/plan/FoodPreferences';
import { IngredientsSheet, type IngredientTarget } from '../../../src/plan/IngredientsSheet';
import { type OptionSources, newRowId, refreshRecipeLibrary, slotOptions, useOptionSources } from '../../../src/home/useMealOptions';
import { trackEvent } from '../../../src/analytics/track';
import { StarterPlanNote } from '../../../src/plan/StarterPlanNote';
import { useTheme } from '../../../src/theme';
import { BottomSheet, Button, Card, EmptyState, FoodArt, IconAction, InlineSkeleton, ListItem, MacroKey, MacroRing, ResponsiveGrid, Icon, PageHeader, Screen, ScreenSkeleton, SegmentedControl, Text, TextField, useToast } from '../../../src/ui';

const t = en.home;
const n = en.nutrition;

interface Target {
  dayIndex: number;
  mealIndex: number;
  slug: string;
  name: string;
  /** The slot's name ("Dinner"): the options fit it. */
  slot: string;
  portions: number;
}

function Nutrition({ data }: { data: PlanData }) {
  const { colors, radius, spacing } = useTheme();
  const { user } = useAuth();
  const { reload } = usePlanData();
  const router = useRouter();
  const toast = useToast();
  const bySlug = useMemo(() => new Map(data.recipes.map((r) => [r.slug, r])), [data]);
  const plan = useMemo(() => {
    const p = NutritionPlanSchema.safeParse((data.nutritionResult as { plan?: unknown } | null)?.plan);
    return p.success ? p.data : null;
  }, [data]);
  const workoutDays = useMemo(() => {
    const p = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
    return p.success ? p.data.days.length : 0;
  }, [data]);

  // The server decides (`my_access`); the database also refuses Pro-only writes without it.
  const [entitled, setEntitled] = useState<boolean | null>(null);
  useEffect(() => {
    if (!user) return;
    void fetchAccess('nutrition').then(setEntitled, () => setEntitled(false));
  }, [user]);

  const [target, setTarget] = useState<Target | null>(null);
  const [editing, setEditing] = useState<IngredientTarget | null>(null);
  const [options, setOptions] = useState<MealOption[] | null>(null);
  const [prefsVersion, setPrefsVersion] = useState(0);
  const sources = useOptionSources(`${String(data.nutritionJobId)}:${prefsVersion}`);
  const [request, setRequest] = useState('');
  const [dayFilter, setDayFilter] = useState<DayTypeFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [making, setMaking] = useState(false);

  if (entitled === null) {
    return <Screen variant="dashboard"><ScreenSkeleton label={en.common.loading} /></Screen>;
  }
  if (!entitled) {
    return (
      <SafeAreaView style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <EmptyState kind="locked" title={n.lockedTitle} body={n.lockedBody} actionLabel={n.lockedCta} onAction={() => router.push('/paywall')} />
      </SafeAreaView>
    );
  }

  // One card per weekday. Training weekdays use the "training" day of the plan, the rest use "rest".
  const trainOn = new Set(trainingWeekdays(workoutDays, data.preferredDays));
  const dayFor = (weekday: (typeof WEEKDAYS)[number]) => {
    const type = trainOn.has(weekday) ? 'training' : 'rest';
    const i = plan?.days.findIndex((d) => d.dayType === type) ?? -1;
    return i >= 0 ? i : 0;
  };

  const compute = (tg: Target, wanted?: string, from: OptionSources | null = sources) => {
    const inDay = plan?.days[tg.dayIndex].meals.map((m) => m.recipeSlug) ?? [];
    const cur = bySlug.get(tg.slug);
    return slotOptions(from, user?.id, { current: { slug: tg.slug, kcal: cur?.kcal ?? null, portions: tg.portions, proteinG: cur?.protein_g ?? null }, slotName: tg.slot, profile: data.mealProfile, usedInDay: inDay, request: wanted }, { result: data.nutritionResult, dayIndex: tg.dayIndex, mealIndex: tg.mealIndex });
  };
  const findRequested = () => {
    if (!target || !request.trim()) return;
    setOptions(compute(target, request));
  };
  /**
   * "Make this meal": nothing in the library matched the typed words, so the server builds one from our ingredients (checked against the
   * person's allergies and diet, scaled to this slot). It then shows up as the first option, like any recipe.
   */
  const makeMeal = async () => {
    if (!target || !sources || !request.trim()) return;
    const cur = bySlug.get(target.slug);
    setMaking(true);
    setError(null);
    const r = await requestMealDraft(request.trim(), target.slot, Math.round((cur?.kcal ?? 0) * target.portions));
    if (r.status !== 'ok') {
      setMaking(false);
      return setError(r.message ?? n.draftError);
    }
    const library = await refreshRecipeLibrary().catch(() => null);
    setMaking(false);
    if (!library) return setError(n.draftError);
    const fresh = { ...sources, library };
    const all = compute(target, undefined, fresh);
    const made = all.find((o) => o.recipe.slug === r.slug);
    if (!made) return setError(n.draftError);
    setOptions([made, ...compute(target, request, fresh).filter((o) => o.recipe.slug !== r.slug)]);
    setPrefsVersion((v) => v + 1);
    toast.show(n.draftMade(r.name), 'success');
  };
  /** "Edit a meal": the same recipe with half a portion more or less. It is saved as a swap of the recipe for itself. */
  const changePortions = async (delta: number) => {
    if (!user || !target) return;
    const next = Math.round((target.portions + delta) * 2) / 2;
    if (next < 0.5 || next > 6) return;
    setSaving(true);
    const outcome = await recordMealSwapOrQueue(user.id, data.nutritionJobId, target.dayIndex, target.mealIndex, baseSlug(target.slug), baseSlug(target.slug), next, newRowId());
    setSaving(false);
    if (outcome === 'failed') return setError(n.swapSaveError);
    setTarget(null);
    toast.show(n.portionsDone(next), 'success');
    if (outcome === 'saved') reload();
  };
  const openSwap = async (tg: Target) => {
    setTarget(tg);
    setOptions(null);
    setError(null);
    setRequest('');
    if (!sources) return setError(n.swapLoadError);
    setOptions(compute(tg));
    trackEvent('meal_option_viewed', { placement: 'nutrition', slot: mealKind(tg.slot), source: usedStarterPlan(data.nutritionResult) ? 'template' : 'planner' });
  };
  const choose = async (o: MealOption) => {
    if (!user || !target) return;
    setSaving(true);
    const outcome = await recordMealSwapOrQueue(user.id, data.nutritionJobId, target.dayIndex, target.mealIndex, baseSlug(target.slug), o.recipe.slug, o.portions, newRowId());
    const ok = outcome !== 'failed';
    if (ok) trackEvent('meal_swapped', { placement: 'nutrition', slot: mealKind(target.slot), source: usedStarterPlan(data.nutritionResult) ? 'template' : 'planner' });
    setSaving(false);
    if (!ok) return setError(n.swapSaveError);
    setTarget(null);
    toast.show(n.swapDone(o.recipe.name), 'success');
    if (outcome === 'saved') reload();
  };

  return (
    <Screen variant="dashboard" onRefresh={reload}>
        <PageHeader title={t.nutritionTitle}  />
        {plan && usedStarterPlan(data.nutritionResult) ? <StarterPlanNote /> : null}
        {plan ? <Text tone="muted">{n.swapNote}</Text> : null}
        {plan ? <View style={{ alignItems: 'flex-start' }}><IconAction icon="cart-outline" label={n.shoppingList} onPress={() => router.push('/shopping')} /></View> : null}
        {plan ? <Button label={en.food.scanFood} variant="teal" onPress={() => router.push('/scan-photo')} /> : null}
        {plan ? <Button label={en.food.logCta} variant="secondary" onPress={() => router.push('/food')} /> : null}
        {plan ? <FoodPreferences onChange={() => setPrefsVersion((v) => v + 1)} /> : null}
        {plan ? (
          <SegmentedControl
            label={n.dayFilter.label}
            value={dayFilter}
            options={[{ value: 'all', label: n.dayFilter.all }, { value: 'training', label: n.dayFilter.training }, { value: 'rest', label: n.dayFilter.rest }]}
            onChange={setDayFilter}
          />
        ) : null}
        {plan ? (
          <ResponsiveGrid gap={spacing.xl}>
            {filterWeekdaysByDayType(WEEKDAYS, (w) => (trainOn.has(w) ? 'training' : 'rest'), dayFilter).map((weekday) => {
              const di = dayFor(weekday);
              const d = plan.days[di];
              const totals = nutritionDayTotals(d, bySlug);
              const targets = data.targets?.[d.dayType];
              return (
                <Card key={weekday} style={{ gap: spacing.sm }}>
                  <Text variant="small" tone="muted">{WEEKDAY_LABELS[weekday]} · {t.dayType[d.dayType]}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
                    <MacroRing
                      kcal={totals.kcal}
                      proteinG={totals.proteinG}
                      carbsG={totals.carbsG}
                      fatG={totals.fatG}
                      label={n.ringLabel(Math.round(totals.kcal), Math.round(totals.proteinG), Math.round(totals.carbsG), Math.round(totals.fatG))}
                    />
                    <View style={{ flex: 1 }}>
                      <Text tone="muted">
                        {Math.round(totals.kcal)} kcal · {Math.round(totals.proteinG)} g protein · {Math.round(totals.carbsG)} g carbs · {Math.round(totals.fatG)} g fat
                        {targets ? ` (${t.target(targets.kcal)})` : ''}
                      </Text>
                      <MacroKey />
                    </View>
                  </View>
                  {/* The meals sit together in one rounded group; a row opens the recipe (chevron), Swap meal is its own action. */}
                  <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md }}>
                  {d.meals.map((m, j) => {
                    const r = bySlug.get(m.recipeSlug);
                    return (
                      <ListItem
                        key={`${m.name}-${j}`}
                        leading={<FoodArt kind={mealKind(m.name)} name={r?.name ?? m.recipeSlug} />}
                        title={m.name}
                        subtitle={`${r?.name ?? m.recipeSlug} · ${n.kcalMeal(Math.round((r?.kcal ?? 0) * m.portions))}`}
                        onPress={() => router.push({ pathname: '/recipe/[slug]', params: { slug: baseSlug(m.recipeSlug), portions: String(m.portions), meal: m.name } })}
                        trailing={<Icon name="chevron-forward" size={18} tone="muted" />}
                        menu={[
                          { label: en.common.openItem, onPress: () => router.push({ pathname: '/recipe/[slug]', params: { slug: baseSlug(m.recipeSlug), portions: String(m.portions), meal: m.name } }) },
                          { label: n.swapMeal, onPress: () => void openSwap({ dayIndex: di, mealIndex: j, slug: m.recipeSlug, name: r?.name ?? m.recipeSlug, slot: m.name, portions: m.portions }) },
                        ]}
                        trailingAction={{
                          label: n.swapMeal,
                          onPress: () => void openSwap({ dayIndex: di, mealIndex: j, slug: m.recipeSlug, name: r?.name ?? m.recipeSlug, slot: m.name, portions: m.portions }),
                        }}
                      />
                    );
                  })}
                  </View>
                </Card>
              );
            })}
          </ResponsiveGrid>
        ) : null}
        {plan ? <Text tone="muted">{plan.rationale}</Text> : null}
      <BottomSheet visible={!!target} onClose={() => setTarget(null)} title={target ? n.swapTitle(target.name) : undefined} closeLabel={en.common.close}>
        <Text tone="muted">{n.swapBody}</Text>
        {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
        {!options && !error ? <InlineSkeleton lines={3} label={en.common.loading} /> : null}
        {options && options.length === 0 ? <Text>{request.trim() ? n.requestNone : n.swapNone}</Text> : null}
        {options && options.length === 0 && request.trim() ? (
          <>
            <Text tone="muted">{n.draftBody}</Text>
            <Button label={n.draftMake} loading={making} onPress={() => void makeMeal()} />
          </>
        ) : null}
        {options?.map((o) => (
          <Button key={o.recipe.slug} label={n.swapPick(o.recipe.name)} variant="secondary" loading={saving} onPress={() => void choose(o)} />
        ))}
        <TextField value={request} onChangeText={setRequest} placeholder={n.requestPlaceholder} accessibilityLabel={n.requestLabel} maxLength={80} onSubmitEditing={findRequested} returnKeyType="search" />
        <Button label={n.requestFind} variant="secondary" onPress={findRequested} />
        <Button label={n.editIngredients} variant="secondary" onPress={() => { const tg = target; setTarget(null); if (tg) setEditing({ dayIndex: tg.dayIndex, mealIndex: tg.mealIndex, recipeSlug: baseSlug(tg.slug), name: tg.name }); }} />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label={n.portionsSmaller} variant="ghost" loading={saving} onPress={() => void changePortions(-0.5)} />
          <Button label={n.portionsBigger} variant="ghost" loading={saving} onPress={() => void changePortions(0.5)} />
        </View>
      </BottomSheet>
      <IngredientsSheet target={editing} data={data} onClose={() => setEditing(null)} onChanged={reload} />
    </Screen>
  );
}

export default function NutritionScreen() {
  return (
    <FocusFade>
      <PlanGate>{(data) => <Nutrition data={data} />}</PlanGate>
    </FocusFade>
  );
}
