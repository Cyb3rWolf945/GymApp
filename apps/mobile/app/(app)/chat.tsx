import { type ComponentRef, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { CHAT_MESSAGE_MAX, type ChatAction } from '@gymapp/shared';
import { useAuth } from '../../src/auth/AuthProvider';
import { en } from '../../src/copy/en';
import { useCoach } from '../../src/coach/useCoach';
import {
  actionSwapRows,
  applyMoveSwaps,
  fetchChatHistory,
  fetchIsElite,
  sendCoachMessage,
  undoMoveSwaps,
  type SwapRow,
} from '../../src/coach/chatApi';
import { chatReducer, initialChatState } from '../../src/coach/chatReducer';
import { fetchMemoryFacts, type MemoryFact } from '../../src/plan/api';
import { usePlanData } from '../../src/home/usePlanData';
import { useReducedMotion } from '../../src/motion';
import { SCREEN_PADDING, solidShadow, useBreakpoint, useTheme } from '../../src/theme';
import { Button, Icon, Mascot, Screen, Text, TextField, useToast } from '../../src/ui';

const t = en.chat;

/** Radius of the speech bubbles, and the small corner that points at whoever said it. */
const BUBBLE_RADIUS = 20;
const SMALL_CORNER = 4;
/** Keep the typing indicator up for a beat so a fast answer still reads as the coach thinking. */
const TYPING_MS = 450;

/** Three bouncing dots beside the mascot, static with Reduce Motion. */
function TypingDots() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const dots = [colors.violet, colors.accent2, colors.violetShadow];
  const values = useRef(dots.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduced) return;
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(v, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduced, values]);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={t.typing}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, backgroundColor: colors.surface, marginBottom: 3, ...solidShadow(colors.cardShadow, 3) }}
    >
      {dots.map((_, i) => (
        <Animated.View
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: dots[i],
            transform: [{ translateY: reduced ? 0 : values[i].interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }],
          }}
        />
      ))}
    </View>
  );
}

/** A movement swap card: the pairs, and the two choices (apply lime-free or keep squats). */
function SwapCard({
  action,
  applied,
  applying,
  onApply,
  onKeep,
}: {
  action: ChatAction;
  applied: boolean;
  applying: boolean;
  onApply: () => void;
  onKeep: () => void;
}) {
  const { colors, spacing } = useTheme();
  const rows = actionSwapRows(action);
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md, gap: spacing.sm, maxWidth: 300, borderWidth: 2.5, borderColor: colors.lime, ...solidShadow(colors.cardShadow, 3) }}>
      <Text variant="caption" style={{ color: colors.accentText, fontWeight: '900', letterSpacing: 0.5, textTransform: 'uppercase' }}>
        {applied ? t.swapTagDone : action.label || t.swapTag}
      </Text>
      {rows.length > 0 ? (
        rows.map((row) => (
          <View key={`${row.from}-${row.to}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text variant="bodyStrong" style={{ color: colors.muted, textDecorationLine: 'line-through', flexShrink: 1 }}>{row.from}</Text>
            <Icon name="arrow-forward" size={16} color={colors.violetText} />
            <Text variant="bodyStrong" style={{ color: colors.ink, flexShrink: 1 }}>{row.to}</Text>
          </View>
        ))
      ) : action.detail ? (
        <Text variant="body" style={{ color: colors.ink }}>{action.detail}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            label={applied ? t.swapApplied : t.swapApply}
            variant="secondary"
            size="medium"
            loading={applying}
            disabled={applied || applying}
            onPress={onApply}
          />
        </View>
        <Button label={t.swapKeep} variant="ghost" size="medium" onPress={onKeep} />
      </View>
    </View>
  );
}

export default function CoachChat() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { colors, spacing, radius } = useTheme();
  const bp = useBreakpoint();
  const { kind } = useCoach();
  const planCtx = usePlanData();
  const plan = planCtx.state.status === 'ready' ? planCtx.state.data : null;
  const [state, dispatch] = useReducer(chatReducer, initialChatState);
  const [draft, setDraft] = useState('');
  const [memories, setMemories] = useState<MemoryFact[]>([]);
  const [swapped, setSwapped] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [entitlement, setEntitlement] = useState<boolean | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const coachName = en.coach.mascots[kind].name;
  const typing = state.typing;

  // Elite only: the screen is the same plans page every other upsell uses, with Elite preselected in the URL.
  useEffect(() => {
    let active = true;
    if (!user) return;
    void fetchIsElite(user.id).then((ok) => {
      if (!active) return;
      setEntitlement(ok);
      if (!ok) router.replace('/paywall?tier=elite');
    });
    return () => {
      active = false;
    };
  }, [user, router]);

  // The memory chips under the header: what the coach remembers, newest first, at most three.
  useEffect(() => {
    let active = true;
    if (!user) return;
    void fetchMemoryFacts(user.id).then((facts) => {
      if (active) setMemories(facts.slice(0, 3));
    });
    return () => {
      active = false;
    };
  }, [user]);

  // The last turns of the conversation, oldest first.
  useEffect(() => {
    let active = true;
    if (!user) return;
    void fetchChatHistory(user.id).then((rows) => {
      if (!active || !rows.length) return;
      dispatch({
        type: 'hydrate',
        messages: rows.map((r) => ({
          id: r.id,
          role: r.role === 'assistant' ? 'coach' : 'user',
          text: r.content,
          ...(r.action ? { action: r.action } : {}),
          ...(r.safety ? { safety: true } : {}),
        })),
      });
    });
    return () => {
      active = false;
    };
  }, [user]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim().slice(0, CHAT_MESSAGE_MAX);
      if (!trimmed || state.typing) return;
      setDraft('');
      dispatch({ type: 'send', text: trimmed });
      const started = Date.now();
      const result = await sendCoachMessage(trimmed);
      const wait = Math.max(0, TYPING_MS - (Date.now() - started));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (result.ok) {
        dispatch({ type: 'reply', response: result.response });
        return;
      }
      dispatch({ type: 'error' });
      if (result.kind === 'offline') toast.show(t.errorOffline, 'offline');
      else if (result.kind === 'forbidden') toast.show(t.errorForbidden, 'error');
      else if (result.kind === 'rate_limited') toast.show(t.errorRateLimited, 'error');
      else if (result.kind === 'rejected') toast.show(t.errorRejected, 'error');
      else toast.show(t.errorGeneric, 'error');
    },
    [state.typing, toast],
  );

  const retry = useCallback(() => {
    const text = state.pending ?? [...state.messages].reverse().find((m) => m.role === 'user' && m.failed)?.text;
    if (!text || state.typing) return;
    dispatch({ type: 'retry' });
    void (async () => {
      const result = await sendCoachMessage(text);
      if (result.ok) {
        dispatch({ type: 'reply', response: result.response });
        return;
      }
      dispatch({ type: 'error' });
      if (result.kind === 'offline') toast.show(t.errorOffline, 'offline');
      else toast.show(t.errorGeneric, 'error');
    })();
  }, [state.pending, state.messages, state.typing, toast]);

  const applySwap = useCallback(
    async (messageId: string, action: ChatAction, rows: readonly SwapRow[]) => {
      if (!user || swapped || applying) return;
      setApplying(true);
      const jobId = plan?.workoutJobId || 'chat';
      const ids = await applyMoveSwaps(user.id, jobId, 0, rows);
      setApplying(false);
      if (ids === null) {
        toast.show(t.swapFailed, 'error');
        return;
      }
      setSwapped(messageId);
      toast.show(t.swappedToast, 'coach', {
        detail: action.detail || t.swappedDetail,
        action: {
          label: t.undo,
          onPress: () => {
            setSwapped(null);
            void undoMoveSwaps(ids);
            toast.show(t.unswapped, 'success');
          },
        },
      });
    },
    [user, swapped, applying, plan, toast],
  );

  const keepSquats = useCallback(() => {
    toast.show(t.keptToast, 'coach', { detail: t.keptDetail });
  }, [toast]);

  // Scroll the newest turn into view when the list grows or the typing indicator appears.
  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 30);
    return () => clearTimeout(id);
  }, [state.messages.length, typing]);

  const status = typing ? t.typing : t.online;

  // While the entitlement check runs the screen stays blank; a non-Elite user is already on the plans page.
  if (entitlement !== true) {
    return <Screen><View /></Screen>;
  }

  return (
    <Screen scroll={false} style={{ flex: 1, padding: 0 }} footer={
      <View style={{ gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.xl, backgroundColor: colors.background }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: SCREEN_PADDING[bp] }}>
          {t.quickReplies.map((q) => (
            <Pressable
              key={q}
              accessibilityRole="button"
              accessibilityLabel={q}
              disabled={typing}
              onPress={() => void send(q)}
              style={[{ height: 44, paddingHorizontal: spacing.md, borderRadius: 14, justifyContent: 'center', backgroundColor: colors.card, borderWidth: 2, borderColor: colors.violetShadow }, typing && { opacity: 0.5 }]}
            >
              <Text variant="bodyStrong" style={{ color: colors.violetText, fontSize: 13 }}>{q}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: SCREEN_PADDING[bp] }}>
          <View style={{ flex: 1 }}>
            <TextField
              value={draft}
              onChangeText={setDraft}
              placeholder={t.inputPlaceholder(coachName)}
              accessibilityLabel={t.inputLabel(coachName)}
              maxLength={CHAT_MESSAGE_MAX}
              returnKeyType="send"
              onSubmitEditing={() => void send(draft)}
              editable={!typing}
              style={{ minHeight: 48, paddingVertical: 12, textAlignVertical: 'center' }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.voice(coachName)}
            onPress={() => toast.show(t.voiceSoon, 'info')}
            style={[{ width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint, ...solidShadow(colors.violetShadow, 3) }]}
          >
            <Icon name="mic-outline" size={22} color={colors.violetText} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.send}
            disabled={!draft.trim() || typing}
            onPress={() => void send(draft)}
            style={[{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.lime, ...solidShadow(colors.limeShadow, 3) }, (!draft.trim() || typing) && { opacity: 0.5 }]}
          >
            <Icon name="arrow-forward" size={22} color={colors.onAccent} />
          </Pressable>
        </View>
      </View>
    }>
      {/* Header: back, mascot with the green online dot, name and status, the Elite badge. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: SCREEN_PADDING[bp], paddingTop: spacing.md, paddingBottom: spacing.sm, backgroundColor: colors.surface, borderBottomWidth: 4, borderBottomColor: colors.cardShadow }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.back}
          onPress={() => router.back()}
          style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.violetTint }}
        >
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Mascot kind={kind} mood={typing ? 'think' : swapped ? 'cheer' : 'happy'} size={44} />
          <View accessible={false} aria-hidden style={{ position: 'absolute', right: 0, bottom: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.teal, borderWidth: 2, borderColor: colors.surface }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title" accessibilityRole="header" aria-level={1} style={{ color: colors.ink, fontSize: 18 }}>{coachName}</Text>
          <Text variant="caption" style={{ color: colors.success, fontWeight: '800' }}>{status}</Text>
        </View>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: colors.sunTint }}>
          <Text variant="caption" style={{ color: colors.onSun, fontWeight: '900' }}>{t.eliteBadge}</Text>
        </View>
      </View>

      {/* What the coach remembers: a bulb, the label and up to three chips; tap to open the memory page. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.remembersLink}
        onPress={() => router.push('/memory')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: SCREEN_PADDING[bp], paddingTop: spacing.sm, paddingBottom: 4 }}
      >
        <Icon name="bulb-outline" size={16} color={colors.violetText} />
        <Text variant="caption" style={{ color: colors.violetText, fontWeight: '900' }}>{t.remembers(coachName)}</Text>
        {memories.map((m) => (
          <View key={m.id} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: colors.violetTint, marginLeft: 4 }}>
            <Text variant="caption" style={{ color: colors.violetText, fontWeight: '900', fontSize: 11 }}>{m.fact}</Text>
          </View>
        ))}
      </Pressable>

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: SCREEN_PADDING[bp], paddingTop: spacing.md, paddingBottom: spacing.lg }}>
        {state.messages.length === 0 && !typing ? (
          <Text variant="body" tone="muted" style={{ textAlign: 'center', marginTop: spacing.lg }}>{t.historyEmpty}</Text>
        ) : null}
        {state.messages.map((m) => {
          const mine = m.role === 'user';
          const bubble = {
            maxWidth: 300,
            paddingHorizontal: 13,
            paddingVertical: 10,
            borderRadius: BUBBLE_RADIUS,
            ...(mine ? { borderBottomRightRadius: SMALL_CORNER } : { borderBottomLeftRadius: SMALL_CORNER }),
          } as const;
          return (
            <View key={m.id} style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: spacing.xs }}>
              {mine ? (
                <Pressable
                  accessibilityRole={m.failed ? 'button' : undefined}
                  accessibilityLabel={m.failed ? `${m.text}, ${t.retry}` : m.text}
                  disabled={!m.failed}
                  onPress={retry}
                  style={[bubble, { backgroundColor: colors.violet, ...solidShadow(colors.violetDeep, 3) }, m.failed && { borderWidth: 2, borderColor: colors.systemRed }]}
                >
                  <Text variant="body" style={{ color: colors.onViolet, fontWeight: '700' }}>{m.text}</Text>
                  {m.failed ? <Text variant="caption" style={{ color: colors.onViolet, marginTop: 4, fontWeight: '800' }}>{t.retry}</Text> : null}
                </Pressable>
              ) : (
                <View style={[bubble, { backgroundColor: colors.surface, ...solidShadow(colors.cardShadow, 3) }]}>
                  <Text variant="body" style={{ color: colors.ink, fontWeight: '700' }}>{m.text}</Text>
                </View>
              )}
              {!mine && m.action ? (
                <SwapCard
                  action={m.action}
                  applied={swapped === m.id}
                  applying={applying}
                  onApply={() => void applySwap(m.id, m.action!, actionSwapRows(m.action!))}
                  onKeep={keepSquats}
                />
              ) : null}
              {!mine && m.safety ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, maxWidth: 300, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: colors.skyTint }}>
                  <Icon name="alert-circle" size={16} color={colors.info} />
                  <Text variant="caption" style={{ color: colors.ink, fontWeight: '800', flex: 1, lineHeight: 18 }}>{t.safety}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
        {typing ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Mascot kind={kind} mood="think" size={32} decorative />
            <TypingDots />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
