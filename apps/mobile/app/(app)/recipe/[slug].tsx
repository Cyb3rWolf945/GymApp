import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Svg, { Circle, Rect } from 'react-native-svg';
import { mealKind, scaleIngredients } from '@gymapp/shared';
import { en } from '../../../src/copy/en';
import { type RecipeDetail, fetchRecipeDetail } from '../../../src/plan/api';
import { fonts, solidShadow, useBreakpoint, useTheme } from '../../../src/theme';
import { Button, Card, EmptyState, FoodArt, Screen, ScreenSkeleton, Text, useToast } from '../../../src/ui';
import { useScreenTitle } from '../../../src/ui/screenTitle';

const r = en.nutrition.recipe;
const MIN_PORTIONS = 0.5;
const MAX_PORTIONS = 4;
const PORTION_STEP = 0.5;

function clampPortions(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  return Math.min(MAX_PORTIONS, Math.max(MIN_PORTIONS, Math.round(value * 2) / 2));
}

function formatPortionCount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export default function RecipeScreen() {
  const { slug, portions: portionsParam, meal } = useLocalSearchParams<{ slug: string; portions?: string; meal?: string }>();
  const router = useRouter();
  const wide = useBreakpoint() === 'expanded';
  const { colors, radius, spacing } = useTheme();
  const toast = useToast();

  const initialPortions = clampPortions(Number(portionsParam) || 1);
  const [portions, setPortions] = useState(initialPortions);
  const [eaten, setEaten] = useState(false);
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ready'; recipe: RecipeDetail | null }>({ status: 'loading' });

  useEffect(() => {
    setPortions(clampPortions(Number(portionsParam) || 1));
    setEaten(false);
  }, [portionsParam, slug]);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    fetchRecipeDetail(String(slug)).then(
      (recipe) => active && setState({ status: 'ready', recipe }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
  }, [slug]);

  const recipe = state.status === 'ready' ? state.recipe : null;
  useScreenTitle(recipe?.name ?? '');

  const scaled = useMemo(() => {
    if (!recipe) return [];
    return scaleIngredients(recipe.ingredients, recipe.servings, portions);
  }, [recipe, portions]);

  const steps = useMemo(() => {
    if (!recipe?.instructions) return [];
    return recipe.instructions.split('\n').map((s) => s.trim()).filter(Boolean);
  }, [recipe]);

  const adjustPortions = (delta: number) => {
    setPortions((current) => clampPortions(current + delta));
  };

  const toggleEaten = () => {
    if (!recipe) return;
    const next = !eaten;
    setEaten(next);
    if (next) {
      const protein = Math.round((recipe.protein_g ?? 0) * portions);
      toast.show(r.loggedTitle(meal || r.mealFallback), 'success', {
        detail: r.loggedDetail(protein),
        action: { label: r.undo, onPress: () => setEaten(false) },
      });
    }
  };

  const body = () => {
    if (state.status === 'loading') return <ScreenSkeleton title={false} label={en.common.loading} />;
    if (state.status === 'error') {
      return (
        <EmptyState
          kind="error"
          title={r.loadError}
          actionLabel={en.common.retry}
          onAction={() => router.replace({ pathname: '/recipe/[slug]', params: { slug: String(slug), portions: String(portions) } })}
        />
      );
    }
    if (!recipe) return <EmptyState kind="missing" title={r.missing} />;

    const m = (v: number | null) => Math.round((v ?? 0) * portions);
    const metaLine = `${meal || r.mealFallback}${recipe.prep_minutes ? ` · ${r.prepMinutes(recipe.prep_minutes)}` : ''} · ${r.highProtein}`;
    const dotColors = [colors.coral, colors.sun, colors.teal, colors.violet];

    return (
      <>
        <View style={{ alignItems: 'center' }}>
          <View
            style={[
              {
                width: '100%',
                height: 216,
                backgroundColor: colors.sky,
                borderRadius: radius.xl,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              },
            ]}
            accessibilityLabel={recipe.name}
          >
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
              <Svg width="100%" height="100%" viewBox="0 0 390 216" preserveAspectRatio="xMidYMid slice">
                <Circle cx="320" cy="36" r="78" fill={colors.skyTint} opacity={0.55} />
                <Circle cx="42" cy="194" r="62" fill={colors.skyTint} opacity={0.55} />
                <Rect x="300" y="74" width="10" height="90" rx="5" fill={colors.skyTint} opacity={0.9} transform="rotate(14 305 119)" />
                <Rect x="318" y="74" width="10" height="90" rx="5" fill={colors.skyTint} opacity={0.9} transform="rotate(14 323 119)" />
              </Svg>
            </View>
            <FoodArt kind={mealKind(meal ?? '')} name={recipe.name} size={196} />
          </View>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 13, lineHeight: 18, color: colors.skyStrong }}>
            {metaLine}
          </Text>
          <Text
            accessibilityRole="header"
            aria-level={1}
            style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 28, lineHeight: 34, color: colors.ink }}
          >
            {recipe.name}
          </Text>
        </View>

        <View testID="macro-tiles" style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1, backgroundColor: colors.coralTint, borderRadius: 16, padding: spacing.sm, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 18, lineHeight: 22, color: colors.ink }}>
              {m(recipe.kcal)}
            </Text>
            <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 11, lineHeight: 14, color: colors.onCoralTint }}>
              {r.kcalLabel}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.violetTint, borderRadius: 16, padding: spacing.sm, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 18, lineHeight: 22, color: colors.ink }}>
              {`${m(recipe.protein_g)} g`}
            </Text>
            <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 11, lineHeight: 14, color: colors.violetText }}>
              {r.proteinLabel}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.sunTint, borderRadius: 16, padding: spacing.sm, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 18, lineHeight: 22, color: colors.ink }}>
              {`${m(recipe.carbs_g)} g`}
            </Text>
            <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 11, lineHeight: 14, color: colors.onSun }}>
              {r.carbsLabel}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.tealTint, borderRadius: 16, padding: spacing.sm, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 18, lineHeight: 22, color: colors.ink }}>
              {`${m(recipe.fat_g)} g`}
            </Text>
            <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 11, lineHeight: 14, color: colors.success }}>
              {r.fatLabel}
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: spacing.sm,
            paddingLeft: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
            ...solidShadow(colors.cardShadow, 4),
          }}
        >
          <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 15, color: colors.ink }}>
            {r.portionsLabel}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Pressable
              onPress={() => adjustPortions(-PORTION_STEP)}
              disabled={portions <= MIN_PORTIONS}
              accessibilityRole="button"
              accessibilityLabel={r.portionLess}
              style={({ pressed }) => [
                {
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: colors.violetTint,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: portions <= MIN_PORTIONS ? 0.45 : pressed ? 0.75 : 1,
                  ...solidShadow(colors.violetShadow, 4),
                },
              ]}
            >
              <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 22, color: colors.violetText }}>−</Text>
            </Pressable>
            <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 20, minWidth: 32, textAlign: 'center', color: colors.ink }}>
              {formatPortionCount(portions)}
            </Text>
            <Pressable
              onPress={() => adjustPortions(PORTION_STEP)}
              disabled={portions >= MAX_PORTIONS}
              accessibilityRole="button"
              accessibilityLabel={r.portionMore}
              style={({ pressed }) => [
                {
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: colors.violetTint,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: portions >= MAX_PORTIONS ? 0.45 : pressed ? 0.75 : 1,
                  ...solidShadow(colors.violetShadow, 4),
                },
              ]}
            >
              <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 22, color: colors.violetText }}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start', gap: spacing.lg, width: '100%' }}>
          <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
          <Card style={{ gap: spacing.sm, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14 }}>
            <Text variant="heading" style={{ fontSize: 16, lineHeight: 20 }}>{r.youNeed}</Text>
            {scaled.map((item, index) => (
              <View key={item.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: dotColors[index % dotColors.length],
                  }}
                />
                <Text style={{ flex: 1, fontFamily: fonts.label, fontWeight: '800', fontSize: 14, color: colors.ink }}>
                  {item.name}
                </Text>
                <Text style={{ fontFamily: fonts.label, fontWeight: '800', fontSize: 14, color: colors.muted }}>
                  {`${item.scaledGrams} g`}
                </Text>
              </View>
            ))}
          </Card>
          </View>
          {steps.length ? (
            <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }}>
              <Card style={{ gap: spacing.sm, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 14 }}>
                <Text variant="heading" style={{ fontSize: 16, lineHeight: 20 }}>{r.steps}</Text>
                {steps.map((s, i) => (
                  <Text key={i}>{`${i + 1}. ${s.replace(/^\d+[.)]\s*/, '')}`}</Text>
                ))}
              </Card>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }} accessibilityLabel={r.allergens}>
          {recipe.allergens.length === 0 ? <Text variant="small" tone="muted">{r.none}</Text> : null}
          {recipe.allergens.map((a) => (
            <View key={a} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface }}>
              <Text variant="small">{r.allergenNames[a] ?? a}</Text>
            </View>
          ))}
        </View>
      </>
    );
  };

  const canShowCta = state.status === 'ready' && !!state.recipe;

  return (
    <Screen
      variant="dashboard"
      style={{ gap: spacing.md }}
      footer={
        canShowCta ? (
          <View style={{ gap: spacing.sm, width: '100%' }}>
            <Pressable
              onPress={toggleEaten}
              accessibilityRole="button"
              accessibilityLabel={eaten ? r.eaten : r.iAteThis}
              style={({ pressed }) => [
                {
                  height: 58,
                  borderRadius: 18,
                  backgroundColor: eaten ? colors.violetTint : colors.lime,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.85 : 1,
                  ...solidShadow(eaten ? colors.violetShadow : colors.limeShadow, 5),
                },
              ]}
            >
              <Text style={{ fontFamily: fonts.title, fontWeight: '900', fontSize: 18, color: eaten ? colors.violetText : colors.onAccent }}>
                {eaten ? r.eaten : r.iAteThis}
              </Text>
            </Pressable>
          </View>
        ) : undefined
      }
    >
      {body()}
      <Button label={en.common.close} variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
