# T05 · Mascot motion: bob, cheer wiggle, tap pop

| | |
|---|---|
| Issue | #350 |
| Depends on | T04 (merged first) |
| Branch | `teamc/350-t05-mascot-motion` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Bring the mascot to life: an idle bob, a wiggle when cheering, and a pop when tapped. None of it under Reduce Motion.

## Read first
- `prototype/Mascot.html` (the `cls` value and the CSS keyframes it refers to in `prototype/Rules.html`: search for `bob`, `wiggle`, `pop`)
- `src/ui/Mascot.tsx` (from T04), `src/motion/index.tsx`, `src/motion/useReducedMotion.ts`

## Build
1. In `Mascot.tsx`, wrap the `Svg` in an `Animated.View`:
   - `bob` (default true): translateY loops 0 → −4 → 0 over 2400 ms, `Easing.inOut(Easing.sin)`, `useNativeDriver: true`.
   - `mood === 'cheer'`: on mount and whenever the mood turns to cheer, rotate −6° → 6° → −4° → 0 over 600 ms, once.
   - New prop `onPress?: () => void`: when set, the mascot is a `Pressable` (`accessibilityRole="button"`, label from `mascotLabel` plus the caller's `accessibilityHint`), and a press plays a pop: scale 1 → 1.12 → 1 in 320 ms, with a light haptic.
   - Under `useReducedMotion()`: no bob, no wiggle, no pop (the press still calls `onPress`).
2. Put the timing values in `src/ui/mascotLogic.ts` as `MASCOT_MOTION = { bobMs: 2400, bobPx: 4, wiggleMs: 600, popMs: 320, popScale: 1.12 }`.
3. Stop the loops on unmount.

## Tests
- `mascotLogic.test.ts`: `MASCOT_MOTION` values.

## Done when
- [ ] The dev screen mascots bob; switching a mascot to cheer wiggles once; a tappable one pops.
- [ ] With Reduce Motion on (web: emulate `prefers-reduced-motion`), nothing moves.
