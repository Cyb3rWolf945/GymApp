# T06 · Coach mascot choice saved and shared

| | |
|---|---|
| Issue | #350 |
| Depends on | T04 (merged first) |
| Branch | `teamc/350-t06-coach-mascot` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The user's chosen mascot is known everywhere through one hook, and it stays in sync with the existing coach style.

## Read first
- `docs/DESIGN.md` §3 (table and "Choice and sync")
- `src/coach/useCoachStyle.ts` (reads and saves `profiles.coach_style`: `calm | direct | hype`)
- `packages/shared/src/ai/coach.ts` (`COACH_STYLES`, `DEFAULT_COACH_STYLE`)
- `src/theme/index.tsx` (how a device preference is saved with `AsyncStorage`)
- `src/copy/en.ts` (search `coach:`)

## Decision (already taken)
The database keeps only the style. The mascot is saved **on the device** (`AsyncStorage`, key `fuelift.coachMascot`). Mapping:

| Mascot | Saves style | Tag |
|---|---|---|
| Kett (default) | `calm` | Friendly |
| Drop | `calm` | Calm |
| Blaze | `hype` | Hype |
| Iron | `direct` | Tough |

When no mascot is saved on the device (new phone), derive it from the style: `calm` → Kett, `hype` → Blaze, `direct` → Iron.

## Build
1. `src/coach/mascot.ts` (pure):
   ```ts
   export const MASCOT_STORAGE_KEY = 'fuelift.coachMascot';
   export const styleForMascot = (k: MascotKind): CoachStyle
   export const mascotForStyle = (s: CoachStyle): MascotKind
   export const parseMascot = (v: unknown): MascotKind | null
   /** Saved mascot if it agrees with the style, else the style's default mascot. */
   export function resolveMascot(saved: unknown, style: CoachStyle): MascotKind
   ```
   "Agrees": `styleForMascot(saved) === style` (so Drop with `calm` stays Drop, but Drop with `hype` becomes Blaze, because the style was changed on another device).
2. `src/coach/useCoach.ts`: `useCoach(): { kind: MascotKind; style: CoachStyle; name: string; setKind: (k: MascotKind) => Promise<boolean> }`. It uses `useCoachStyle()`, reads the saved mascot once, and `setKind` saves the mascot locally and calls `save(styleForMascot(k))`. Share updates between screens the same way `useCoachStyle` does (a module-level listener set).
3. Copy in `en.ts` under `coach.mascots`:
   ```ts
   mascots: {
     kett: { name: 'Kett', tag: 'Friendly', line: 'Hi! I’ll keep it warm and simple.' },
     drop: { name: 'Drop', tag: 'Calm', line: 'Hey. We’ll go steady, one day at a time.' },
     blaze: { name: 'Blaze', tag: 'Hype', line: 'YES! Let’s go break some records!' },
     iron: { name: 'Iron', tag: 'Tough', line: 'Numbers first. Show up, I’ll do the rest.' },
   },
   yourCoach: (name: string) => `Your coach: ${name}`,
   change: 'Change',
   coachMe: (name: string) => `Coach me, ${name}`,
   ```

## Tests
`src/coach/mascot.test.ts`: both mappings; `parseMascot` rejects junk; `resolveMascot` cases: nothing saved + each style, Drop + calm → Drop, Drop + hype → Blaze, Iron + direct → Iron, junk + direct → Iron.

## Done when
- [ ] Tests pass. Nothing visible changes yet (T07 uses it).
