# T27 · Community feed screen

| | |
|---|---|
| Issue | #361 (this task closes it) |
| Depends on | T19, T23 (merged first) |
| Branch | `teamc/361-t27-community-ui` |
| Rules | [`RULES.md`](RULES.md): read it first |

> **Start only after Claude has closed #360** (Community backend: tables, RLS, guardrail, feed function). Read the merged PR of #360 first for the API.

## Goal
A public feed where people share wins and relate to each other. Not a competition.

## Read first
- `docs/DESIGN.md` §5.10 and §6
- Picture: `screens/each/Community.jpg`
- Prototype: `prototype/Community.html` (tabs, intro, post card, reactions, share card, privacy line)
- The API added by #360 (look for `community` in `src/` and `supabase/functions` after it merges)

## Build
1. Route `app/(app)/community.tsx`, title "Community". Turn on `FEATURES.community` (T18) so the Today strip, the Profile row and "Post win" lead here.
2. Tabs: Like you / Everyone / Comebacks / Firsts (`SegmentedControl`, scrolls horizontally on narrow phones). Intro line with the mascot per tab ("People with your goal and kit.", "Wins from everyone.", "Back after a break.", "First times.").
3. Post card: avatar (initials on a deep colour: `violetDeep`, `#C2410C`, `#1F5FA8`, `tealDeep` by user id), name, goal tag pill, "<place> · <n> days a week · <time ago>". A coloured hero card (by kind: record `sunTint`, first `tealTint`, comeback `coralTint`, milestone `violetTint`) with the author's mascot (`cheer`, 64 px), the title ("Bench 65 kg × 8") and detail. Their text. Reactions: **Me too**, **Inspired**, **High five** as chunky chips with counts; tap toggles with a pop. Me too also shows the toast "I’ll show you more wins like this". Long-press or a "…" menu: Report.
4. "Share a win" button at the top and the dark "Your win today" card at the bottom (from the latest workout record): pick the win, add an optional line (max 140 chars), preview, Post. Privacy line under it: "You share only what you pick. Body data stays private."
5. Empty, loading (skeleton) and error states with the mascot.
6. **No ranks, positions, leaderboards or follower counts anywhere.**

## Tests
Pure helpers (avatar colour, time-ago, reaction toggle with optimistic count) with tests. E2E `community.spec.ts` against the local stack: open, switch tab, react, undo.

## Done when
- [ ] Matches `Community.jpg`. Posting goes through the #360 API (guardrail errors shown kindly).
- [ ] Closes #361.
