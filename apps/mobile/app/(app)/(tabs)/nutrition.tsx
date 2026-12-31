import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  repairNutritionPlan, type DayTypeFilter, filterWeekdaysByDayType, baseSlug, mealKind, WEEKDAYS, WEEKDAY_LABELS, WorkoutPlanSchema, type MealOption, nutritionDayTotals, trainingWeekdays, usedStarterPlan, weekdayOf } from '@gymapp/shared';
import { useAuth } from '../../../src/auth/AuthProvider';
import { CoachNote } from '../../../src/coach/CoachNote';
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
import { BottomSheet, Button, Card, EmptyState, FoodArt, InlineSkeleton, ListItem, MacroKey, MacroRing, ResponsiveGrid, Icon, Screen, ScreenSkeleton, SegmentedControl, Text, TextField, useToast } from '../../../src/ui';
import { solidShadow } from '../../../src/theme';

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
  const slotTints: Record<string, string> = { breakfast: colors.sunTint, snack: colors.coralTint, lunch: colors.skyTint, dinner: colors.violetTint, other: colors.tealTint };
  const { user } = useAuth();
  const { reload } = usePlanData();
  const router = useRouter();
  const toast = useToast();
  const bySlug = useMemo(() => new Map(data.recipes.map((r) => [r.slug, r])), [data]);
  const plan = useMemo(() => {
    return repairNutritionPlan((data.nutritionResult as { plan?: unknown } | null)?.plan);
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

  const [eaten, setEaten] = useState<Record<string, boolean>>({});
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
  if (!plan) {
    return (
      <Screen variant="dashboard">
        <Text accessibilityRole="header" aria-level={1} style={{ fontSize: 30, lineHeight: 36, fontFamily: 'Nunito_900Black', color: colors.ink }}>{t.nutritionTitle}</Text>
        <EmptyState kind="workout" title={n.planErrorTitle} body={n.planErrorBody} actionLabel={en.home.update.action} onAction={() => router.push('/update-plan')} />
      </Screen>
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
  const todayWeekday = weekdayOf(new Date());
  const todayDi = dayFor(todayWeekday);
  const todayDay = plan?.days[todayDi];
  const todayTotals = todayDay ? nutritionDayTotals(todayDay, bySlug) : null;
  const todayTargets = todayDay ? (data.targets?.[todayDay.dayType] ?? null) : null;
  const eatenKcal = todayDay
    ? todayDay.meals.reduce((sum, m, j) => (eaten[`${todayWeekday}-${todayDi}-${j}`] ? sum + (bySlug.get(m.recipeSlug)?.kcal ?? 0) * m.portions : sum), 0)
    : 0;
  const leftKcal = Math.max(0, Math.round((todayTargets?.kcal ?? todayTotals?.kcal ?? 0) - Math.round(eatenKcal)));
  const eatenProtein = todayDay
    ? todayDay.meals.reduce((sum, m, j) => (eaten[`${todayWeekday}-${todayDi}-${j}`] ? sum + (bySlug.get(m.recipeSlug)?.protein_g ?? 0) * m.portions : sum), 0)
    : 0;
  const eatenCarbs = todayDay
    ? todayDay.meals.reduce((sum, m, j) => (eaten[`${todayWeekday}-${todayDi}-${j}`] ? sum + (bySlug.get(m.recipeSlug)?.carbs_g ?? 0) * m.portions : sum), 0)
    : 0;
  const eatenFat = todayDay
    ? todayDay.meals.reduce((sum, m, j) => (eaten[`${todayWeekday}-${todayDi}-${j}`] ? sum + (bySlug.get(m.recipeSlug)?.fat_g ?? 0) * m.portions : sum), 0)
    : 0;
  const toggleEaten = (key: string, slot: string) => {
    const next = !eaten[key];
    setEaten((prev) => ({ ...prev, [key]: next }));
    if (next) toast.show(n.eatenDone(slot), 'success');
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
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <Text accessibilityRole="header" aria-level={1} style={{ fontSize: 30, lineHeight: 36, fontFamily: 'Nunito_900Black', color: colors.ink }}>{t.nutritionTitle}</Text>
          {plan ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={en.food.scanFood}
              onPress={() => router.push('/scan-photo')}
              style={[{
                height: 46, paddingHorizontal: 16, borderRadius: 16, backgroundColor: colors.tealTint,
                flexDirection: 'row', alignItems: 'center', gap: 8,
              }, solidShadow(colors.tealShadow, 4)]}
            >
              <Icon name="scan" size={18} color={colors.success} />
              <Text style={{ fontSize: 15, fontFamily: 'Nunito_900Black', color: colors.onTealTint }}>{en.food.scanFood}</Text>
            </Pressable>
          ) : null}
        </View>
        {plan && todayDay && todayTotals ? (
          <View style={[{
            backgroundColor: colors.teal, borderRadius: 28, padding: 18, gap: 14, overflow: 'hidden',
          }, solidShadow(colors.tealDeep, 6)]}>
            <View style={{ position: 'absolute', right: -40, top: -50, width: 160, height: 160 }} accessible={false} pointerEvents="none">
              <Svg width={160} height={160} viewBox="0 0 160 160" aria-hidden>
                <Circle cx={80} cy={80} r={76} fill={colors.tealTint} opacity={0.35} />
              </Svg>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.sm }}>
              <View style={{ flexDirection: 'column' }}>
                <Text style={{ fontSize: 13, fontFamily: 'Nunito_800ExtraBold', color: colors.onTeal }}>{n.heroLeft}</Text>
                <Text style={{ fontSize: 44, lineHeight: 44, fontFamily: 'Nunito_900Black', color: colors.onTeal }}>{leftKcal.toLocaleString('en-US')}</Text>
                <Text style={{ fontSize: 13, fontFamily: 'Nunito_800ExtraBold', color: colors.onTeal }}>kcal of {Math.round(todayTargets?.kcal ?? todayTotals.kcal).toLocaleString('en-US')}</Text>
              </View>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.card }}>
                <Text style={{ fontSize: 13, fontFamily: 'Nunito_900Black', color: colors.tealDeep }}>{t.dayType[todayDay.dayType]}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {([
                { name: n.macros.protein, val: `${Math.round(eatenProtein)} g`, eaten: eatenProtein, target: todayTargets?.proteinG ?? todayTotals.proteinG, color: colors.violet },
                { name: n.macros.carbs, val: `${Math.round(eatenCarbs)} g`, eaten: eatenCarbs, target: todayTargets?.carbsG ?? todayTotals.carbsG, color: colors.sun },
                { name: n.macros.fat, val: `${Math.round(eatenFat)} g`, eaten: eatenFat, target: todayTargets?.fatG ?? todayTotals.fatG, color: colors.coral },
              ]).map((m) => (
                <View key={m.name} style={{ flex: 1, backgroundColor: colors.card, borderRadius: 16, padding: 10, gap: 6 }}>
                  <Text style={{ fontSize: 12, fontFamily: 'Nunito_800ExtraBold', color: colors.muted }}>{m.name}</Text>
                  <Text style={{ fontSize: 16, fontFamily: 'Nunito_900Black', color: colors.ink }}>{m.val}</Text>
                  <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' }}>
                    <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, Math.round((m.eaten / Math.max(1, m.target)) * 100))}%`, backgroundColor: m.color }} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        {plan && todayDay ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text accessibilityRole="header" aria-level={2} style={{ fontSize: 19, fontFamily: 'Nunito_900Black', color: colors.ink }}>{n.yourMeals}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={n.shoppingList} onPress={() => router.push('/shopping')} hitSlop={8}>
                <Text style={{ fontSize: 14, fontFamily: 'Nunito_800ExtraBold', color: colors.tint }}>{n.shoppingLink}</Text>
              </Pressable>
            </View>
            <View style={{ gap: 10 }}>
              {todayDay.meals.map((m, j) => {
                const r = bySlug.get(m.recipeSlug);
                const kind = mealKind(m.name);
                const key = `${todayWeekday}-${todayDi}-${j}`;
                const isEaten = !!eaten[key];
                const slotName = m.name.split('·')[0].trim();
                return (
                  <View key={`${m.name}-${j}`} style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 22, padding: 10 }, solidShadow(colors.cardShadow, 5)]}>
                    <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: slotTints[kind], alignItems: 'center', justifyContent: 'center' }}>
                      <FoodArt kind={kind} name={r?.name ?? m.recipeSlug} size={46} />
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${m.name}: ${r?.name ?? m.recipeSlug}`}
                      onPress={() => router.push({ pathname: '/recipe/[slug]', params: { slug: baseSlug(m.recipeSlug), portions: String(m.portions), meal: m.name } })}
                      style={{ flex: 1, minWidth: 0, gap: 2 }}
                    >
                      <Text style={{ fontSize: 12, fontFamily: 'Nunito_800ExtraBold', color: colors.muted }}>{m.name}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 15, fontFamily: 'Nunito_900Black', color: isEaten ? colors.muted : colors.ink, textDecorationLine: isEaten ? 'line-through' : 'none' }}>{r?.name ?? m.recipeSlug}</Text>
                      <Text style={{ fontSize: 12, fontFamily: 'Nunito_700Bold', color: colors.muted }}>{Math.round((r?.kcal ?? 0) * m.portions)} kcal · {Math.round((r?.protein_g ?? 0) * m.portions)} g protein</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={n.swapMeal}
                      onPress={() => void openSwap({ dayIndex: todayDi, mealIndex: j, slug: m.recipeSlug, name: r?.name ?? m.recipeSlug, slot: m.name, portions: m.portions })}
                      style={[{
                        width: 48, height: 48, borderRadius: 16, backgroundColor: colors.violetTint, alignItems: 'center', justifyContent: 'center',
                      }, solidShadow(colors.violetShadow, 4)]}
                    >
                      <Icon name="swap-horizontal-outline" size={20} color={colors.violetText} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isEaten ? n.eatenLabel(r?.name ?? m.recipeSlug) : n.markEaten(r?.name ?? m.recipeSlug)}
                      onPress={() => toggleEaten(key, slotName)}
                      style={[{
                        width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: isEaten ? colors.lime : colors.card,
                        borderWidth: isEaten ? 0 : 2.5,
                        borderColor: colors.border,
                      }, solidShadow(isEaten ? colors.limeShadow : colors.cardShadow, 4)]}
                    >
                      <Icon name="checkmark" size={22} color={isEaten ? colors.onAccent : colors.muted} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
        {plan && usedStarterPlan(data.nutritionResult) ? <StarterPlanNote /> : null}
        {plan ? <Text tone="muted">{n.swapNote}</Text> : null}
        {plan ? <View style={{ alignItems: 'flex-start' }}><Button label={en.food.logCta} variant="secondary" onPress={() => router.push('/food')} /></View> : null}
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
        {plan ? <CoachNote label={en.plan.preview.why} text={plan.rationale} /> : null}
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
