import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { NutritionPlanSchema, WorkoutPlanSchema, activeChecked, isVirtualSlug, buildShoppingList, shoppingMealOptions, trainingWeekdays, validMealKey, type ShoppingRecipe } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { en } from '../../src/copy/en';
import { PlanGate } from '../../src/home/PlanGate';
import { type PlanData, PlanDataProvider } from '../../src/home/usePlanData';
import { clearCheckedItems, fetchCheckedItems, fetchShoppingRecipes, setItemChecked } from '../../src/plan/api';
import { fonts, radius, solidShadow, useTheme } from '../../src/theme';
import { AnimatedStrike, Button, Card, EmptyState, Icon, PageHeader, ResponsiveGrid, Screen, ScreenSkeleton, Select, Text, type IconName, useToast } from '../../src/ui';
import { PageTour } from '../../src/tour/PageTour';

const t = en.nutrition.shopping;

/** One glyph per aisle, so the list reads at a glance. */
const CATEGORY_ICONS: Record<string, IconName> = {
  produce: 'leaf',
  meat: 'restaurant',
  fish_seafood: 'fish',
  dairy: 'water',
  eggs: 'egg',
  grains: 'basket',
  legumes: 'flower',
  plant_protein: 'leaf',
  nuts_seeds: 'sparkles',
  fats_oils: 'water',
  condiments: 'flask',
  spices: 'flame',
};

function Shopping({ data }: { data: PlanData }) {
  const { spacing, colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ meal?: string }>();
  const toast = useToast();
  const [recipes, setRecipes] = useState<Map<string, ShoppingRecipe> | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const plan = useMemo(() => {
    const p = NutritionPlanSchema.safeParse((data.nutritionResult as { plan?: unknown } | null)?.plan);
    return p.success ? p.data : null;
  }, [data]);
  const weekdays = useMemo(() => {
    const w = WorkoutPlanSchema.safeParse((data.workoutResult as { plan?: unknown } | null)?.plan);
    const training = w.success ? trainingWeekdays(w.data.days.length, data.preferredDays).length : 0;
    return { training, rest: 7 - training };
  }, [data]);

  // The list is derived from the current plan, so it follows plan changes and meal swaps (the data reloads after a swap).
  const load = useCallback(async () => {
    setError(null);
    setRecipes(null);
    try {
      // Meals with a swapped ingredient have their own recipe (already worked out in the plan data); the rest come from the library.
      const slugs = [...new Set(plan?.days.flatMap((d) => d.meals.map((m) => m.recipeSlug)).filter((slug) => !isVirtualSlug(slug)) ?? [])];
      const [r, c] = await Promise.all([fetchShoppingRecipes(slugs), fetchCheckedItems(data.nutritionJobId)]);
      setRecipes(new Map([...r, ...data.shoppingOverrides]));
      setChecked(new Set(c));
    } catch {
      setError(t.loadError);
    }
  }, [plan, data.nutritionJobId, data.shoppingOverrides]);
  useEffect(() => {
    void load();
  }, [load]);

  // The chosen meal lives in the URL (`/shopping?meal=0-1`), so it survives a reload and can be shared; anything else is "All meals".
  const meal = validMealKey(plan, Array.isArray(params.meal) ? params.meal[0] : params.meal);
  const mealOptions = useMemo(() => {
    const names = new Map(data.recipes.map((r) => [r.slug, r.name]));
    return [
      { value: '', label: t.allMeals },
      ...(plan ? shoppingMealOptions(plan) : []).map((o) => ({ value: o.key, label: t.mealOption(en.home.dayType[o.dayType], o.slot, names.get(o.recipeSlug) ?? o.recipeSlug) })),
    ];
  }, [plan, data.recipes]);
  const groups = useMemo(() => (plan && recipes ? buildShoppingList(plan, weekdays, recipes, meal) : []), [plan, recipes, weekdays, meal]);
  const done = useMemo(() => activeChecked(groups, checked), [groups, checked]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const toggle = async (label: string, grams: number) => {
    if (!user) return;
    const next = !done.has(label);
    setChecked((prev) => new Set(next ? [...prev, label] : [...prev].filter((l) => l !== label)));
    if (!(await setItemChecked(user.id, data.nutritionJobId, label, grams, next))) {
      setChecked((prev) => new Set(next ? [...prev].filter((l) => l !== label) : [...prev, label]));
      setError(t.saveError);
    }
  };
  const clear = async () => {
    const before = checked;
    setChecked(new Set());
    if (!(await clearCheckedItems(data.nutritionJobId))) {
      setChecked(before);
      setError(t.saveError);
    }
  };

  /** Tick/untick every item in a group; each item persists like a single toggle (offline-safe). Undo restores the previous state. */
  const toggleAll = async (group: (typeof groups)[number], target: boolean) => {
    if (!user) return;
    const before = checked;
    const next = new Set(checked);
    for (const i of group.items) {
      if (target) next.add(i.label);
      else next.delete(i.label);
    }
    setChecked(next);
    let ok = true;
    for (const i of group.items) {
      ok = (await setItemChecked(user.id, data.nutritionJobId, i.label, i.grams, target)) && ok;
    }
    if (!ok) {
      setChecked(before);
      setError(t.saveError);
      return;
    }
    toast.show(target ? t.checkedAll : t.uncheckedAll, 'success', {
      action: {
        label: t.undo,
        onPress: () => {
          setChecked(before);
          void Promise.all(group.items.map((i) => setItemChecked(user.id, data.nutritionJobId, i.label, i.grams, before.has(i.label))));
        },
      },
    });
  };

  return (
    <Screen variant="dashboard" onRefresh={load}>
        <PageTour page="shopping" />
        <PageHeader title={t.title} />
        {error && !recipes ? <EmptyState kind="error" title={error} actionLabel={en.common.retry} onAction={() => void load()} /> : null}
        {error && recipes ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
        {!recipes && !error ? <ScreenSkeleton title={false} cards={3} label={en.common.loading} /> : null}
        {recipes && total === 0 ? <EmptyState kind="list" title={t.empty} actionLabel={en.home.tabs.nutrition} onAction={() => router.replace('/nutrition')} /> : null}
        {total > 0 ? (
          <View
            style={{
              backgroundColor: colors.teal,
              borderRadius: radius.lg,
              paddingVertical: 14,
              paddingHorizontal: 16,
              gap: 8,
              ...solidShadow(colors.tealDeep, 5),
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
              <Text style={{ fontSize: 18, fontFamily: fonts.title, color: colors.onTeal }}>{t.checkedCount(done.size, total)}</Text>
              <Text style={{ fontSize: 13, fontFamily: fonts.label, color: colors.onTeal }}>{t.thisWeek}</Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={t.checkedCount(done.size, total)}
              accessibilityValue={{ min: 0, max: total, now: done.size }}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done.size}
              style={{ height: 12, borderRadius: 6, backgroundColor: colors.tealDeep, overflow: 'hidden' }}
            >
              <View
                style={{
                  width: `${total ? Math.round((done.size / total) * 100) : 0}%`,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: colors.card,
                }}
              />
            </View>
          </View>
        ) : null}
        {plan && plan.days.length > 0 ? (
          <Select testID="shopping-meal" label={t.filter} options={mealOptions} value={meal ?? ''} onChange={(v) => router.setParams({ meal: v || undefined })} />
        ) : null}
        <ResponsiveGrid gap={spacing.lg}>
        {groups.map((g) => {
          const checkedCount = g.items.filter((i) => done.has(i.label)).length;
          const allChecked = checkedCount === g.items.length;
          return (
            <View key={g.category} style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flex: 1 }}>
                  <Icon name={CATEGORY_ICONS[g.category] ?? 'cart'} size={16} tone="muted" />
                  <Text style={{ fontSize: 13, fontFamily: fonts.title, letterSpacing: 0.6, color: colors.muted, textTransform: 'uppercase' }}>
                    {t.categories[g.category] ?? g.category}
                  </Text>
                </View>
                <Button
                  label={allChecked ? t.uncheckAll : t.checkAll}
                  variant="ghost"
                  onPress={() => void toggleAll(g, !allChecked)}
                />
              </View>
              <Card
                style={{
                  borderRadius: 22,
                  paddingVertical: 4,
                  paddingHorizontal: 12,
                  gap: 0,
                  ...solidShadow(colors.cardShadow, 4),
                }}
              >
                {g.items.map((i, idx) => {
                  const isChecked = done.has(i.label);
                  return (
                    <Pressable
                      key={i.label}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isChecked }}
                      aria-checked={isChecked}
                      accessibilityLabel={i.label}
                      onPress={() => void toggle(i.label, i.grams)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        minHeight: 56,
                        gap: 12,
                        borderTopWidth: idx === 0 ? 0 : 2,
                        borderTopColor: colors.surfaceAlt,
                      }}
                    >
                      <View
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 11,
                          alignItems: 'center',
                          justifyContent: 'center',
                          ...(isChecked
                            ? { backgroundColor: colors.teal, ...solidShadow(colors.tealDeep, 3) }
                            : { backgroundColor: colors.card, borderWidth: 2.5, borderColor: colors.divider, ...solidShadow(colors.divider, 3) }),
                        }}
                      >
                        {isChecked ? <Icon name="checkmark" size={18} color={colors.onViolet} /> : null}
                      </View>
                      <View style={{ flex: 1, alignItems: 'flex-start' }}>
                        <AnimatedStrike active={isChecked}>
                          <Text style={{ fontSize: 15, fontFamily: fonts.title, color: isChecked ? colors.muted : colors.ink }}>{i.label}</Text>
                        </AnimatedStrike>
                      </View>
                      <Text style={{ fontSize: 13, fontFamily: fonts.label, color: colors.muted }}>{i.quantity}</Text>
                    </Pressable>
                  );
                })}
              </Card>
            </View>
          );
        })}
        </ResponsiveGrid>
        {done.size > 0 ? <Button label={t.clear} variant="secondary" onPress={() => void clear()} /> : null}
        <Button label={en.common.close} variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}

/** Outside the tabs, so it brings its own plan data: without a provider `usePlanData` stays on "loading" forever. */
export default function ShoppingScreen() {
  return (
    <PlanDataProvider>
      <PlanGate>{(data) => <Shopping data={data} />}</PlanGate>
    </PlanDataProvider>
  );
}
