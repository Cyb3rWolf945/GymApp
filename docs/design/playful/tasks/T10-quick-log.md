# T10 · Quick log sheet with the coach

| | |
|---|---|
| Issue | #351 (this task closes it) |
| Depends on | T05, T06, T08, T09 (merged first) |
| Branch | `teamc/351-t10-quick-log` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Tapping Log opens a sheet with the coach, who reacts to what you log.

## Read first
- Picture: `screens/each/QuickLog.jpg`
- Prototype: `prototype/QuickLog.html` (layout, tile colours, all lines in `renderVals()`)
- `src/ui/BottomSheet.tsx` (use it; don't change it), `src/nav/TabBar.tsx` (the Log button from T09), `src/nav/tabBarLogic.ts` (`fabKind`)
- Existing actions to reuse: the workout start/resume (`useWorkout()` in `src/workout/WorkoutProvider.tsx`, and `fabKind` in `src/nav/tabBarLogic.ts`), weigh-in (`/checkin`), meal log (`/food`), scan (`/scan`).
- **Water does not exist yet in the app.** This task adds a device-only water counter (no database change).

## Build
0. **Water counter** (device only): `src/home/water.ts` (pure) + `src/home/useWater.ts` (hook).
   - Storage key `fuelift.water.<YYYY-MM-DD>` in `AsyncStorage`, value in ml. A new day starts at 0.
   - `waterGoalMl(weightKg?: number)`: `round(35 × kg / 250) × 250`, clamped 1500–4000; 2500 when the weight is unknown.
   - `useWater(): { ml: number; goal: number; add: (ml: number) => void; undo: () => void }`, shared between screens with a listener set (like `useCoachStyle`). The weight comes from the latest check-in or profile if it is easy to read; otherwise pass nothing.
   - Add a Follow-up line to the PR: "Water is stored on the device only; syncing it needs a migration (Claude)."
1. `src/home/QuickLogSheet.tsx`, opened by the Log button (`visible` state lives in the tab bar or a small context).
   - **Top**: `header` (violet) panel, radius 28, with the title "Quick log" (Nunito 900 24, white), the date chip, and the user's mascot (`useCoach().kind`, 150 px, tappable) with a white speech bubble (title Nunito 900 16, subtitle Nunito 700 13 `muted`).
   - **Tiles** (2 columns, the first full width), each a chunky pressable card with an icon tile:

     | Tile | Colour | Action |
     |---|---|---|
     | Start <workout name> / Resume workout / Log weight | `accent` fill (the one lime action) | same as `fabKind` did |
     | Water +250 ml | `skyTint` | log 250 ml water |
     | Scan a meal | `tealTint` | `router.push('/scan')` |
     | Weigh in | `sunTint` | `router.push('/checkin')` |
     | Log a meal | `coralTint` | `router.push('/food')` |

   - "Close" text button at the bottom.
2. Coach reactions: a pure `quickLogLine(event, state)` in `src/home/quickLogLines.ts` returning `{ mood, title, sub }`. Use the prototype lines:
   - open: happy, "Hey <name>! What did you just do?" / "Tap a tile. I’ll do the maths."
   - water logged: cheer, "Glug glug!" / "One tap = one glass." ; when the goal is reached: cheer, "Water goal hit!" / "Goal hit. Nice work!"
   - weigh-in saved: happy, "Saved: <kg> kg" / the trend line if known ("Down 0.2 kg this week. Steady.")
   - tap the mascot: think, one tip from the list (water short, "Psst. Lunch is next.", "<workout> is waiting.")
3. Each log fires a toast (`success` for water, with **Undo** that removes the 250 ml).

## Tests
- `water.test.ts`: the goal formula and clamps, the day key, add and undo.
- `quickLogLines.test.ts`: each event, the goal-hit branch, the name fallback ("Hey! What did you just do?" when no name).
- E2E: new `apps/e2e/tests/quick-log.spec.ts`: tap Log, the sheet shows the coach and 5 tiles; tap Water, the bubble says "Glug glug!" and an Undo toast shows.

## Done when
- [ ] Matches `QuickLog.jpg` in light and dark.
- [ ] Every tile does its action; Water has Undo.
- [ ] Closes #351.
