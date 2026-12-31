import { type ComponentProps, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Linking, Platform, Pressable, type StyleProp, View, type ViewStyle } from 'react-native';
import {
  DEFAULT_SELECTION, FOUNDING_COUPON, PAID_TIERS, type PaidTier, type PlanInterval, type PlanSelection, TRIAL_DAYS, annualSavingsPercent, formatMoney, isSelected,
  moveSelection, perDayMoney, pickCurrency, CURRENCIES, resolvePrices, selectInterval, selectTier, type Currency,
} from '@gymapp/shared';
import { trackEvent } from '../analytics/track';
import { useAuth } from '../auth/AuthProvider';
import { useCoach } from '../coach/useCoach';
import { en } from '../copy/en';
import { type PaywallData, fetchPaywall, saveCurrency, startCheckout } from '../plan/api';
import { CoachAdvice } from './CoachAdvice';
import { useRecommendation } from './useRecommendation';
import { deviceCurrency, readStoredCurrency, storeCurrency } from './deviceCurrency';
import { NATIVE_DRIVER, FadeSlideIn, durationFor, easing, useChunkyPress, useHaptics, usePressSpring, useReducedMotion } from '../motion';
import { DEPTH, mixColors, solidShadow, useBreakpoint, useTheme } from '../theme';
import { EmptyState, Icon, Mascot, ScreenSkeleton, SegmentedControl, Text } from '../ui';
type MascotKind = ComponentProps<typeof Mascot>['kind'];

const t = en.paywall;

export { DEFAULT_SELECTION, type PlanSelection };

interface Options {
  /** Where the plans are shown, for analytics and for where Stripe sends a cancelled checkout back to. */
  placement: 'paywall' | 'account_modal';
  /** The choice restored after Stripe sends someone back. Without it the coach's suggestion is preselected. */
  initial?: PlanSelection;
  /** Called with the choice just before leaving for Stripe, so the caller can remember it. */
  onCheckoutStart?: (selection: PlanSelection) => void;
  /** What goes under the main button, such as "See my plan first". */
  secondary?: ReactNode;
}

/**
 * The plans: Monthly / Annual toggle, a card per tier, and Stripe Checkout (web). One implementation for the paywall
 * page and step 2 of the account modal. Returns the scrolling `body` and a `footer` (the pinned button and small
 * print in `select` mode; nothing in `buttons` mode).
 */
export function usePlanPicker({ placement, initial, onCheckoutStart, secondary }: Options): { body: ReactNode; footer: ReactNode } {
  const { user } = useAuth();
  const { colors, spacing } = useTheme();
  // Three narrow cards side by side on tablets: a smaller price keeps "/year" on one line.
  const bp = useBreakpoint();
  const compact = bp === 'compact';
  const priceVariant = bp === 'medium' ? 'heading' : 'display';
  const [data, setData] = useState<PaywallData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<PlanSelection>(initial ?? DEFAULT_SELECTION);
  const recommendation = useRecommendation();
  const coach = useCoach();
  // The suggestion is preselected once it is known, unless the choice was restored or already made by hand.
  const touched = useRef(Boolean(initial));
  const suggested = recommendation?.tier;
  useEffect(() => {
    if (suggested && !touched.current) setSelection((s) => selectTier(s, suggested));
  }, [suggested]);
  // The currency: the account's billing currency (locked) > this device's choice > the profile's > the region's default.
  const [chosenCurrency, setChosenCurrency] = useState<Currency | null>(readStoredCurrency);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const web = Platform.OS === 'web';
  const { interval } = selection;
  const tierArt: Record<PaidTier, { tint: string; deep: string; icon: 'barbell-outline' | 'sparkles' | 'trophy-outline' }> = {
    basic: { tint: colors.skyTint, deep: colors.skyStrong, icon: 'barbell-outline' },
    pro: { tint: colors.violetTint, deep: colors.violetDeep, icon: 'sparkles' },
    elite: { tint: colors.sunTint, deep: colors.onSun, icon: 'trophy-outline' },
  };
  const cards = useRef<Partial<Record<PaidTier, { focus?: () => void } | null>>>({});
  const haptic = useHaptics();

  useEffect(() => {
    if (!user) return;
    let active = true;
    setFailed(false);
    void fetchPaywall(user.id).then(
      (d) => {
        if (!active) return;
        setData(d);
        trackEvent('paywall_view', { variant: resolvePrices(d.rows, user.id, pickCurrency({ locked: d.locked, stored: readStoredCurrency(), saved: d.saved, fallback: deviceCurrency() }).currency).variant, placement });
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
  }, [user, placement, attempt]);

  // Only currencies with a complete price set are offered, so a half-configured currency never shows an empty paywall.
  const available = useMemo(() => CURRENCIES.filter((c) => data && user && resolvePrices(data.rows, user.id, c).prices.length > 0), [data, user]);
  const picked = pickCurrency({ locked: data?.locked, stored: chosenCurrency, saved: data?.saved, fallback: deviceCurrency() });
  const currency: Currency = available.includes(picked.currency) ? picked.currency : (available[0] ?? 'usd');
  const locked = picked.locked;
  const resolved = useMemo(() => (data && user ? resolvePrices(data.rows, user.id, currency) : { variant: 'default', prices: [] }), [data, user, currency]);
  const price = useMemo(() => {
    const byKey = new Map(resolved.prices.map((p) => [p.lookup_key, p]));
    return (tier: PaidTier, i: 'month' | 'year') => byKey.get(`${tier}_${i === 'month' ? 'monthly' : 'annual'}`);
  }, [resolved]);
  const money = (cents: number) => formatMoney(cents, currency);

  const switchCurrency = (next: Currency) => {
    if (locked || next === currency) return;
    setChosenCurrency(next);
    storeCurrency(next);
    if (user) void saveCurrency(user.id, next);
  };

  const subscribe = async (tier: PaidTier) => {
    const key = price(tier, interval)?.lookup_key;
    if (!key) return;
    setBusy(tier);
    setError(null);
    trackEvent('checkout_start', { price_key: key, variant: resolved.variant, placement });
    onCheckoutStart?.({ tier, interval });
    // The founding offer only applies to Pro annual; the server enforces that too.
    const result = await startCheckout(key, currency, key === FOUNDING_COUPON.lookupKey, placement === 'account_modal' ? 'account_modal' : undefined);
    setBusy(null);
    if (!result) return setError(t.checkoutError);
    if ('error' in result) {
      // The server decides: a locked account is sent to its own currency.
      if (result.locked) setChosenCurrency(result.locked);
      return setError(result.error);
    }
    await Linking.openURL(result.url);
  };

  if (failed || (data && resolved.prices.length === 0)) {
    return { body: <EmptyState kind="error" title={t.loadError} actionLabel={en.common.retry} onAction={() => setAttempt((n) => n + 1)} />, footer: null };
  }
  if (!data) return { body: <ScreenSkeleton title={false} cards={2} label={en.common.loading} />, footer: null };

  const chosen = price(selection.tier, interval);
  const choose = (tier: PaidTier) => {
    touched.current = true;
    if (tier === selection.tier) return;
    haptic();
    setSelection((s) => selectTier(s, tier));
  };
  // Arrow keys move the selection (and the focus) through the cards.
  const onKey = (e: { key: string; preventDefault: () => void }) => {
    const next = moveSelection(selection, e.key);
    if (next.tier === selection.tier) return;
    e.preventDefault();
    haptic();
    touched.current = true;
    setSelection(next);
    cards.current[next.tier]?.focus?.();
  };

  const body = (
    <>
      {recommendation ? <CoachAdvice recommendation={recommendation} selected={selection.tier} /> : null}
      {/* Currency and interval sit side by side in one compact row, so the cards stay above the fold. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
        {available.length > 1 && !locked ? (
          <View style={{ flex: 1, minWidth: 140 }}>
            <SegmentedControl label={t.currencyLabel} options={available.map((c) => ({ value: c, label: t.currencies[c] }))} value={currency} onChange={switchCurrency} />
          </View>
        ) : locked ? (
          <View style={{ flex: 1, minWidth: 140 }}>
            <Text variant="small" tone="muted" accessibilityLiveRegion="polite">{t.currencyLocked(currency.toUpperCase())}</Text>
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 140 }}>
          <IntervalToggle interval={interval} onChange={(i) => setSelection((s) => selectInterval(s, i))} />
        </View>
      </View>
      {/* The cards are one single-choice group. Tiers side by side from `medium`, stacked on phones. */}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t.title}
        style={{ flexDirection: compact ? 'column' : 'row', alignItems: compact ? 'stretch' : 'flex-start', gap: 10 }}
      >
        {/* gap 10 between cards; stacked on phones, 3 columns from `medium` up */}
          {PAID_TIERS.map((tier) => {
            const p = price(tier, interval);
            const monthly = price(tier, 'month');
            if (!p) return null;
            const savings = interval === 'year' && monthly ? annualSavingsPercent(monthly.cents, p.cents) : 0;
            return (
              <PlanCard
                key={tier}
                selected={isSelected(selection, tier)}
                recommended={recommendation?.tier === tier}
                pick={recommendation?.tier === tier ? { name: en.coach.mascots[coach.kind].name, kind: coach.kind } : undefined}
                label={t.chosen(t.plans[tier].name, interval === 'month' ? t.monthly : t.annual)}
                onSelect={() => choose(tier)}
                onKey={web ? onKey : undefined}
                cardRef={(node) => {
                  cards.current[tier] = node;
                }}
                style={compact ? undefined : { flex: 1 }}
              >
                {/* Only the selected card shows the word "Selected", so colour is never the only signal. */}
                <View style={[compact ? { flexDirection: 'row', alignItems: 'center', gap: spacing.md } : { gap: spacing.xs }]}>
                  <View style={[compact ? { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 } : { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}>
                    <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isSelected(selection, tier) ? tierArt[tier].deep : tierArt[tier].tint }}>
                      <Icon name={tierArt[tier].icon} size={22} color={isSelected(selection, tier) ? colors.onViolet : tierArt[tier].deep} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
                        <Text variant="heading">{t.plans[tier].name}</Text>
                        {isSelected(selection, tier) ? <Text variant="small" tone="accent">{t.selected}</Text> : null}
                      </View>
                      <Text variant="footnote" tone="muted">{t.plans[tier].line}</Text>
                    </View>
                  </View>
                  <FadeSlideIn key={`price-${interval}`} style={compact ? { alignItems: 'flex-end' } : { gap: 2 }}>
                    <Text variant={compact ? 'bodyStrong' : priceVariant} style={compact ? { fontSize: 19, fontWeight: '900' } : undefined}>
                      {interval === 'month' ? t.perMonth(money(p.cents)) : t.perYear(money(p.cents))}
                    </Text>
                    <Text variant={compact ? 'footnote' : 'body'} tone="muted">
                      {t.perDay(perDayMoney(p.cents, interval, currency))}{savings > 0 ? ` · ${t.savings(savings)}` : ''}
                    </Text>
                  </FadeSlideIn>
                </View>
                {/* Only the selected card opens up, with a compact two-column checklist. */}
                {isSelected(selection, tier) ? (
                  <FadeSlideIn key="features" style={{ gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 2, borderTopColor: colors.divider }}>
                    {tier === 'elite' ? <Text tone="accent">{t.eliteHighlight(money(Math.max(0, (price('elite', 'month')?.cents ?? 0) - (price('pro', 'month')?.cents ?? 0))).replace(/[.,]00$/, ''))}</Text> : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {t.plans[tier].features.map((f) => (
                        <View key={f} style={{ width: '48%' }}>
                          <Text variant="small">{`• ${f}`}</Text>
                        </View>
                      ))}
                    </View>
                    {interval === 'year' ? <Text variant="small" tone="muted">{t.trial(TRIAL_DAYS)}</Text> : null}
                  </FadeSlideIn>
                ) : null}
              </PlanCard>
            );
          })}
      </View>
      {!web ? <Text tone="muted">{t.webOnly}</Text> : null}
    </>
  );

  const openLegal = (doc: 'terms' | 'privacy') => void Linking.openURL(`${window.location.origin}/legal/${doc}`);
  // One primary button for the selected plan; its label and the price line under it cross-fade when the plan or interval changes.
  const ctaLabel = t.cta(t.plans[selection.tier].name, chosen ? (interval === 'month' ? t.perMonth(money(chosen.cents)) : t.perYear(money(chosen.cents))) : '');
  const footer = (
    <>
      {error ? <Text tone="danger" accessibilityRole="alert">{error}</Text> : null}
      {web ? (
        <FadeSlideIn key={`cta-${selection.tier}-${interval}`}>
          <PrimaryCta label={ctaLabel} loading={busy === selection.tier} disabled={!chosen} onPress={() => void subscribe(selection.tier)} />
        </FadeSlideIn>
      ) : null}
      {web && chosen ? (
        <View style={{ gap: spacing.xs }}>
          <FadeSlideIn key={`fine-${selection.tier}-${interval}`}>
            {/* One paragraph, so the pinned footer leaves the cards room on a phone. */}
            <Text variant="footnote" tone="muted">
              {interval === 'year' ? <Text variant="footnote" tone="muted">{`${t.afterTrial(TRIAL_DAYS, money(chosen.cents))} `}</Text> : null}
              <Text variant="footnote" tone="muted">{t.stripe}</Text>
            </Text>
          </FadeSlideIn>
        </View>
      ) : null}
      {secondary || web ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.md }}>
          {secondary}
          {web && chosen ? (
            <>
              <Pressable accessibilityRole="link" onPress={() => openLegal('terms')}><Text variant="small" tone="accent">{t.terms}</Text></Pressable>
              <Pressable accessibilityRole="link" onPress={() => openLegal('privacy')}><Text variant="small" tone="accent">{t.privacy}</Text></Pressable>
            </>
          ) : null}
        </View>
      ) : null}
    </>
  );
  return { body, footer };
}

/** The mark on the suggested card: a lime pill floating at the top-right edge, with the coach's little face. */
function PickBadge({ name, kind }: { name: string; kind: MascotKind }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[
        { position: 'absolute', top: -11, right: 16, zIndex: 2, flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 3, paddingLeft: 4, paddingRight: spacing.sm, borderRadius: 12, backgroundColor: colors.lime },
        solidShadow(colors.limeShadow, 3),
      ]}
    >
      <Mascot kind={kind} mood="happy" size={18} />
      <Text variant="footnote" style={{ color: colors.onAccent, fontWeight: '900' }}>{en.paywall.pick(name)}</Text>
    </View>
  );
}

/** The one lime button under the plans: tall, rounded and chunky like the mockup. */
function PrimaryCta({ label, loading, disabled, onPress }: { label: string; loading: boolean; disabled: boolean; onPress: () => void }) {
  const { colors, minTapTarget } = useTheme();
  const press = useChunkyPress(6);
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={{ minHeight: Math.max(60, minTapTarget), marginBottom: 6, opacity: inactive ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          { flex: 1, height: 60, borderRadius: 20, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
          solidShadow(colors.limeShadow, inactive ? 6 : press.shadow),
          { transform: [{ translateY: press.translateY }] },
        ]}
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text variant="bodyStrong" style={{ color: colors.onAccent, fontWeight: '900', fontSize: 18 }}>{label}</Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** Monthly / Annual with a highlight that slides from one to the other (instant with reduced motion). */
function IntervalToggle({ interval, onChange }: { interval: PlanInterval; onChange: (i: PlanInterval) => void }) {
  const { colors, radius, spacing, minTapTarget } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(interval === 'year' ? 1 : 0)).current;
  useEffect(() => {
    const to = interval === 'year' ? 1 : 0;
    if (reduced) x.setValue(to);
    else Animated.timing(x, { toValue: to, duration: durationFor('base', false), easing: easing('standard'), useNativeDriver: NATIVE_DRIVER }).start();
  }, [interval, reduced, x]);
  const half = Math.max(0, (width - 8) / 2);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [0, half] });
  const option = (value: PlanInterval, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: interval === value }}
      aria-pressed={interval === value}
      accessibilityLabel={label}
      onPress={() => onChange(value)}
      style={{ flex: 1, minHeight: minTapTarget - 8, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text variant="bodyStrong" tone={interval === value ? undefined : 'muted'} style={interval === value ? { color: colors.onViolet } : undefined}>{label}</Text>
    </Pressable>
  );
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, gap: spacing.xs / 2 }}
    >
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 4, left: 4, bottom: 4, width: half, borderRadius: radius.pill, backgroundColor: colors.violet, transform: [{ translateX }] }} />
      {option('month', t.monthly)}
      {option('year', t.annual)}
    </View>
  );
}

/**
 * One plan card, a radio in a single-choice group. Tap or click anywhere to select. Only the selected card has the accent
 * border, the tinted background and the check mark (and the word "Selected", so colour is never the only signal).
 * Selecting animates the colours and pops the check in. Web: unselected cards lighten their border and lift on hover, and
 * show a focus ring for the keyboard. Pressed: a slight shrink. Reduced motion: instant colours, no pop, no shrink.
 */
function PlanCard({ selected, recommended, pick, label, onSelect, onKey, cardRef, style, children }: {
  selected: boolean;
  recommended: boolean;
  pick?: { name: string; kind: MascotKind };
  label: string;
  onSelect: () => void;
  onKey?: (e: { key: string; preventDefault: () => void }) => void;
  cardRef: (node: { focus?: () => void } | null) => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { colors, elevation, minTapTarget } = useTheme();
  const reduced = useReducedMotion();
  const press = usePressSpring(0.98);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const on = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) on.setValue(selected ? 1 : 0);
    else Animated.timing(on, { toValue: selected ? 1 : 0, duration: durationFor('base', false) - 50, easing: easing('standard'), useNativeDriver: false }).start();
  }, [selected, reduced, on]);
  const idle = hovered && !selected ? mixColors(colors.divider, colors.accentBorder, 0.5) : colors.divider;
  const unselectedBorder = recommended ? colors.lime : idle;
  const borderColor = on.interpolate({ inputRange: [0, 1], outputRange: [unselectedBorder, colors.accentBorder] });
  const backgroundColor = on.interpolate({ inputRange: [0, 1], outputRange: [colors.card, colors.card] });
  const webProps = Platform.OS === 'web'
    ? ({
        onKeyDown: onKey,
        tabIndex: selected ? 0 : -1,
        onFocus: (e: { target?: { matches?: (s: string) => boolean } }) => setFocused(Boolean(e.target?.matches?.(':focus-visible'))),
        onBlur: () => setFocused(false),
      } as object)
    : {};
  return (
    <Pressable
      ref={cardRef as never}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onSelect}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[{ minHeight: minTapTarget, borderRadius: 24 }, style]}
      {...webProps}
    >
      <Animated.View style={{ transform: [{ scale: press.scale }] }}>
        <Animated.View
          style={[
            { gap: 10, padding: 14, borderRadius: 24, borderWidth: 3, borderColor, backgroundColor, marginBottom: selected ? DEPTH.card : DEPTH.small },
            selected ? solidShadow(colors.accentBorder, DEPTH.card) : solidShadow(recommended ? colors.lime : colors.cardShadow, DEPTH.small),
            // Hover lifts an unselected card a little; a selected card does not change on hover.
            hovered && !selected ? elevation.mid : undefined,
            focused ? { outlineStyle: 'solid', outlineWidth: 3, outlineColor: colors.focusRing, outlineOffset: 2 } as object : undefined,
          ]}
        >
          {pick ? <PickBadge name={pick.name} kind={pick.kind} /> : null}
          {children}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/** The picker on a page: body then footer in one column. */
export function PlanPicker(props: Options) {
  const { body, footer } = usePlanPicker(props);
  return (
    <>
      {body}
      {footer}
    </>
  );
}
