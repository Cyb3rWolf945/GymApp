# Playful design: task list

Each task is one PR. Give the tasks to DeepSeek **one at a time, in the order below**, and merge each PR before starting a task that depends on it. Tasks in the same wave don't depend on each other.

## Running it in Antigravity
Setup: [`ANTIGRAVITY.md`](ANTIGRAVITY.md). Orchestrator prompt: [`ORCHESTRATOR_PROMPT.md`](ORCHESTRATOR_PROMPT.md). Pattern diagram: [`ORCHESTRATION.md`](ORCHESTRATION.md). After all tasks: the consistency pass in [`CONSISTENCY_PROMPT.md`](CONSISTENCY_PROMPT.md).

## Setup in VS Code (once)
1. Clone the repo, open the folder in VS Code and run these commands:
   ```
   corepack enable
   pnpm install
   ```
2. Make sure `pnpm test` passes on `main` before you start.

## Prompt to give DeepSeek for each task
Replace `T01-colour-tokens` with the task's file name:
```
You are working in the GymApp repo (this folder). Do task docs/design/playful/tasks/T01-colour-tokens.md.
First read docs/design/playful/tasks/RULES.md, then the task file, then only the files they list.
Look at the pictures and prototype files the task names, and copy the look and copy exactly.
Create the branch named in the task file from origin/main, implement, add the tests the task lists,
run pnpm lint, pnpm typecheck, pnpm test and the web export until they pass,
then commit, push and open the PR to main as RULES.md says. Do only this task.
```

## Tasks
| Wave | Task | Issue | Depends on | Who |
|---|---|---|---|---|
| 1 | [T01 · Playful colour tokens and light by default](T01-colour-tokens.md) | #349 | — | DeepSeek |
| 1 | [T11 · recommendPlan logic](T11-recommend-plan.md) | #352 | — | DeepSeek |
| 1 | [T21 · coachReaction logic for live sets](T21-coach-reaction.md) | #357 | — | DeepSeek |
| 2 | [T02 · Nunito font everywhere](T02-nunito.md) | #349 | T01 | DeepSeek |
| 2 | [T04 · Mascot component](T04-mascot-svg.md) | #350 | T01 | DeepSeek |
| 3 | [T03 · Chunky press for buttons, cards and chips](T03-chunky-press.md) | #349 ✔ closes | T01, T02 | DeepSeek |
| 3 | [T05 · Mascot motion: bob, cheer wiggle, tap pop](T05-mascot-motion.md) | #350 | T04 | DeepSeek |
| 3 | [T06 · Coach mascot choice saved and shared](T06-coach-mascot.md) | #350 | T04 | DeepSeek |
| 4 | [T07 · Coach picker in Settings](T07-coach-picker.md) | #350 ✔ closes | T03, T05, T06 | DeepSeek |
| 4 | [T08 · Toast redesign](T08-toast.md) | #351 | T03, T04 | DeepSeek |
| 4 | [T09 · Tab bar with a raised Log button](T09-tab-bar.md) | #351 | T03 | DeepSeek |
| 4 | [T12 · Plans page with the coach’s advice](T12-plans-page.md) | #352 ✔ closes | T03, T05, T06, T11 | DeepSeek |
| 4 | [T13 · Onboarding header and coach bubble on every step](T13-onboarding-bubble.md) | #353 | T03, T05, T06 | DeepSeek |
| 4 | [T16 · Building your plan: the coach at work](T16-building-plan.md) | #354 | T05, T06 | DeepSeek |
| 4 | [T18 · Today: violet header and week strip](T18-today-header.md) | #355 | T03, T05, T06 | DeepSeek |
| 4 | [T20 · Exercise how-to page](T20-exercise-page.md) | #356 ✔ closes | T03, T05 | DeepSeek |
| 4 | [T22 · Live workout with the coach reacting to each set](T22-live-workout.md) | #357 | T05, T06, T21 | DeepSeek |
| 4 | [T24 · Food plates, scanner tags and the Scan button](T24-food-plates.md) | #358 ✔ closes | T03 | DeepSeek |
| 4 | [T25 · 3D body look and controls](T25-body-look.md) | #359 ✔ closes | T03 | DeepSeek |
| 5 | [T10 · Quick log sheet with the coach](T10-quick-log.md) | #351 ✔ closes | T05, T06, T08, T09 | DeepSeek |
| 5 | [T14 · Onboarding: Welcome with the coach and Pick your coach first](T14-onboarding-coach-step.md) | #353 | T07, T13 | DeepSeek |
| 5 | [T15 · Onboarding: Where you train with a live exercise count, and the live body](T15-where-you-train.md) | #353 ✔ closes | T13 | DeepSeek |
| 5 | [T17 · Account and plan sheet after the build](T17-account-sheet.md) | #354 ✔ closes | T12, T16 | DeepSeek |
| 5 | [T23 · Workout done with the coach and the effort meter](T23-workout-done.md) | #357 ✔ closes | T08, T22 | DeepSeek |
| 5 | [T28 · Coach chat screen (Elite)](T28-chat-ui.md) | #363 ✔ closes | T08, T18 | DeepSeek (after Claude: #362) |
| 5 | [T29 · Notifications inbox screen](T29-notifications-ui.md) | #364 | T08, T18 | DeepSeek (after Claude: #364 backend) |
| 6 | [T19 · Today: missed-day card, workout card, rings and Community strip](T19-today-cards.md) | #355 ✔ closes | T10, T18 | DeepSeek |
| 7 | [T26 · Appearance picker and the dark pass](T26-appearance.md) | #365 ✔ closes | T05, T19, T23 | DeepSeek |
| 7 | [T27 · Community feed screen](T27-community-ui.md) | #361 ✔ closes | T19, T23 | DeepSeek (after Claude: #360) |

Backend tasks for Claude (not DeepSeek) are in [`CLAUDE_TASKS.md`](CLAUDE_TASKS.md).

## Resources for every task
- Spec: `docs/DESIGN.md`
- Screens: `docs/design/playful/screens/each/<Screen>.jpg`
- Prototype source: `docs/design/playful/prototype/<Screen>.html` (how to read it: `docs/design/playful/README.md`)
- Finished drawings: `docs/design/playful/assets/` (40 mascots, 4 plates, 6 body figures, contact sheets)
- `docs/design/playful/tools/render-prototype-svg.js`: re-renders a prototype component to static SVG (node; see the file header).

## Checking a DeepSeek PR before you merge
1. CI is green.
2. The screenshots in the PR match the task's screen picture, in light and dark.
3. The PR only touches the files the task lists, plus tests and `en.ts`.
4. Nothing under `supabase/` changed.
