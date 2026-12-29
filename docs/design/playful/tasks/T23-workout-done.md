# T23 · Workout done with the coach and the effort meter

| | |
|---|---|
| Issue | #357 (this task closes it) |
| Depends on | T08, T22 (merged first) |
| Branch | `teamc/357-t23-workout-done` |
| Rules | [`RULES.md`](RULES.md): read it first |

## Goal
The end of a workout is a celebration: the cheering coach reacts to how it felt, the stats pop in, and you can post your win.

## Read first
- Picture: `screens/each/Summary.jpg`
- Prototype: `prototype/Summary.html` (header, bubble reactions per answer, stat tiles, effort meter, buttons)
- `app/(app)/workout-summary.tsx` (records via `detectPRs`, volume, the rating chips `t.ratings`, feedback sent to the server, share card)

## Build
1. Header (`header` violet, radius 28) with confetti (once, `useCelebrateOnce`), the mascot (140 px, `cheer`, tap = "High five!" pop) holding a trophy (a small sun-coloured trophy SVG next to its hand), and a bubble. Title "Workout done!" (white, Nunito 900 26).
2. Bubble line by the rating the user picks (existing ratings, mapped in order Too easy / Easy / Just right / Hard):

   | Rating | Mood | Line | Sub |
   |---|---|---|---|
   | none yet | cheer | the record line ("New best on bench! 65 kg × 8.") or "You lifted <tonnes> today." | "How did it feel? Tell me below." |
   | Too easy | happy | "Too easy? Then 2.5 kg more next time." | "Next week gets a bit harder" |
   | Easy | happy | "Smooth! A small step up next week." | "Same plan, a little heavier." |
   | Just right | cheer | "Sweet spot! That’s how you grow." | "Keeping you on track" |
   | Hard | think | "Tough one, and you still finished." | "Next week eases off a little" |

   Put it in a pure `summaryLine(rating, record, volumeKg)` with tests. The rating is still sent with the existing feedback call.
3. 4 stat tiles in a row: Time, Lifted (kg), Sets, Best (the top record or "—"), each a white tile with a coloured icon tile.
4. **Your effort**: 10 segments (height 14, radius 7, gap 4) from `accent` to `coral` (mix with `mixColors`), filled up to the effort score, and a note under it ("Hard but doable. The best zone for gains." for 7–8; "Room to push. Next week asks a bit more." for ≤ 6; "Max effort. Tomorrow is a rest day for a reason." for 9–10). Pure `effortScore(sets, rating)` → 1–10: start from the share of target reps hit (×10), +1 for Hard, −1 for Too easy, clamp 1–10. Tests.
5. Buttons: "Post win" (`secondary`; when `FEATURES.community` opens the share flow of T29, else the existing share card) and "Done" (lime).

## Tests
`summaryLine` and `effortScore` tests. E2E: the existing summary/feedback test passes.

## Done when
- [ ] Matches `Summary.jpg`. Feedback is still saved.
- [ ] Closes #357.
