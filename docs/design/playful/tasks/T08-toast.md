# T08 · Toast redesign

| | |
|---|---|
| Issue | #351 |
| Depends on | T03, T04 (merged first) |
| Branch | `teamc/351-t08-toast` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
Toasts become bright cards that spring in from the top, with a coloured border, an icon tile, a detail line, Undo, and a shrinking time bar.

## Read first
- `docs/DESIGN.md` §4 (Toast)
- Pictures: `screens/each/Toast.jpg`, `screens/10-toasts-tabbar.jpg` (all kinds)
- Prototype: `prototype/Toast.html` (exact sizes and colours per kind)
- `src/ui/Toast.tsx` (provider and `useToast().show(message, tone, { detail, action })`), `src/ui/logic.ts` (`ToastTone`, `pushToast`, `toastLifetime`, `toastPlacement`), `src/ui/logic.test.ts`, `src/ui/Celebration.tsx`

## Build
1. Extend `ToastTone` in `src/ui/logic.ts` to `'info' | 'success' | 'error' | 'warning' | 'record' | 'coach' | 'missed' | 'offline'`. Existing callers keep working: `info` looks like `coach`, `warning` looks like `missed`.
2. Pure style map in `logic.ts`:
   ```ts
   export function toastStyle(tone: ToastTone): { border: ColorRole; tile: ColorRole; icon: IconName | 'mascot'; sticky: boolean; confetti: boolean }
   ```
   | Tone | Border and shadow | Icon tile | Icon | Sticky | Confetti |
   |---|---|---|---|---|---|
   | success | `accent` | `accent` | checkmark (on `onAccent`) | no | no |
   | record | `sun` | `sun` | trophy | no | yes |
   | coach, info | `violet` | `violetTint` | the user's mascot face (`Mascot` 40 px, `useCoach().kind`) | no | no |
   | missed, warning | `coral` | `coralTint` | calendar | no | no |
   | offline | `sky` | `skyTint` | cloud-offline | no | no |
   | error | `danger` | `coralTint` | alert-circle | **yes** | no |

   `ColorRole` is a key of `Palette` whose value is a string.
3. Look (`Toast.tsx`), from `prototype/Toast.html`: white card (`surface`), radius 20, 2.5 px border and `0 5px 0` shadow in the border colour, padding 12, a 44 px rounded (14) icon tile, title Nunito 900 16, detail Nunito 700 13 `muted`, the action as a dark pill button (`text` fill, `background` text, radius 12, Nunito 900 14). Under the card, a 4 px time bar in the border colour that shrinks from full width to 0 over the lifetime (4000 ms; not for sticky toasts). Top offset 48 px from the safe area top. Max width 420, centred on wide screens.
4. Motion: spring in from −120 px to 0 (`motion.springs` or stiffness 420, damping 24), out by sliding up and fading in 200 ms. Reduce Motion: fade only. Keep swipe-up to dismiss and pause on hover/focus (already in the file).
5. `record` also fires `Celebration` once.
6. Keep: one toast at a time (a new one replaces the old one), the haptic (`toastFeedback`), screen-reader announcement.

## Tests
`logic.test.ts`: `toastStyle` for every tone; `error` is sticky; `record` has confetti; `info` maps to the coach style; lifetime 4000 for non-sticky.

## Done when
- [ ] Every existing toast in the app still shows (grep `toast.show(`), now with the new look.
- [ ] The dev components screen has a button per tone, and they match `10-toasts-tabbar.jpg`.
