# Rules for every playful design task

Read this file, then your task file. Your task file is your whole scope.

## Where things are
| What | Path |
|---|---|
| Design spec (tokens, mascots, screens, privacy) | `docs/DESIGN.md` |
| Picture of each screen, one per file | `docs/design/playful/screens/each/<Screen>.jpg` |
| Prototype source of each screen (layout, colours, copy, reactions) | `docs/design/playful/prototype/<Screen>.html` |
| Mascots as finished SVG, 4 kinds × 5 moods × light/dark | `docs/design/playful/assets/mascots/<kind>-<mood>[-dark].svg` |
| Food plates as finished SVG | `docs/design/playful/assets/plates/<dish>.svg` |
| Body figure as finished SVG | `docs/design/playful/assets/body/*.svg` |
| Contact sheets to compare by eye | `docs/design/playful/assets/mascots-sheet.png`, `plates-body-sheet.png` |
| How to read the prototype files | `docs/design/playful/README.md` |
| Project rules | `CLAUDE.md` (binding) |

The app is in `apps/mobile` (Expo, expo-router, TypeScript). Shared logic is in `packages/shared/src` (import it as `@gymapp/shared`). Paths in task files are relative to `apps/mobile/` unless they start with `packages/`, `supabase/` or `docs/`.

## How to work
1. `git fetch origin && git checkout -b teamc/<issue>-<task-id>-<slug> origin/main`. The branch name is given in your task file.
2. Read the task file, then **only** the files it lists. Use `grep -n` and line ranges for big files.
3. Open the screen picture and the prototype file named in the task. Copy colours, sizes, spacing and copy **exactly**. Never invent copy. If a string is missing, write it in the same style: English, second person, short, verb-first buttons, no guilt.
4. Pure logic goes in a `.ts` file with a `.test.ts` next to it (Vitest). Components stay thin.
5. Run the checks from the repo root:
   ```
   pnpm install
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm --filter mobile exec expo export --platform web
   ```
   Fix every failure. Then `git merge origin/main` and run them again.
6. Commit `[team-c] feat: <task title> (#<issue>)`, push, open a PR to `main`:
   - Title: `<task id>: <task title>`.
   - Body: `Part of #<issue>`, or `Closes #<issue>` when the task file says it closes the issue. Then what changed, decisions you took, how to verify, and 2 screenshots (light and dark) of the web export (`pnpm --filter mobile exec expo start --web`).
   - Label the PR `needs-review`.
7. Stop. One task per PR.

## Always
- Colours come from the theme (`useTheme().colors`). Never hard-code a hex in a screen; add a token in `src/theme/tokens.ts` if one is missing. Exception: SVG art (mascots, plates, body) keeps its own fixed colours, like the prototype.
- Every user-facing string goes in `src/copy/en.ts`.
- Animation goes through `src/motion` (`useReducedMotion`, `useHaptics`, `PopIn`, `FadeSlideIn`, `usePressSpring`). With Reduce Motion on, nothing moves.
- Tap targets ≥ 44 pt (`MIN_TAP_TARGET`). Text contrast ≥ 4.5:1. Every button and image has an `accessibilityLabel`; pure decoration has `accessible={false}`.
- Keep the iOS behaviours that exist: navigation, sheets, wheels, haptics, pull to refresh, edge swipe back.
- Works on phone, tablet and desktop (`useBreakpoint`), light and dark.
- Keep existing tests green. If a test asserted the old look (colour, font), update it to the new values and say so in the PR.

## Never
- Touch migrations (`supabase/migrations`), Edge Functions (`supabase/functions`), auth, Stripe or payment logic, guardrails, ads or deploy config. Tasks that need these are marked **CLAUDE** and are not yours.
- Change data formats sent to or read from Supabase, unless your task file says so.
- Refactor code your task does not need. Rename or delete exported names other files use.
- Commit secrets or `.env` files. Force-push `main`. Merge your own PR.
- Add a new npm dependency unless your task file names it.

## If you are stuck
Ship the part listed under "Done when", list the rest under "Follow-ups" in the PR body, and stop.
