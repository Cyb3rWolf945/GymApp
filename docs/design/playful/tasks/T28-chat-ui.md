# T28 · Coach chat screen (Elite)

| | |
|---|---|
| Issue | #363 (this task closes it) |
| Depends on | T08, T18 (merged first) |
| Branch | `teamc/363-t28-chat-ui` |
| Rules | [`RULES.md`](RULES.md): read it first |

> **Start only after Claude has closed #362** (the `coach-chat` Edge Function with the entitlement check, guardrails and JSON output). Read its merged PR for the request and response shape.

## Goal
Elite users can chat with their coach, who knows their plan.

## Read first
- `docs/DESIGN.md` §5.11 and §6
- Picture: `screens/each/Chat.jpg`
- Prototype: `prototype/Chat.html`
- `app/(app)/memory.tsx` (what the coach remembers), the client for #362

## Build
1. Route `app/(app)/chat.tsx`. Turn on `FEATURES.chat` (the Today header button). Non-Elite users opening it see the Plans page with Elite preselected (`/paywall?tier=elite`; add that param to the paywall if missing).
2. Header: back, the mascot (44 px) with a green online dot, the name, "Online · knows your plan", an Elite badge (`sun`). Under it a "<Name> remembers" chip row from memory items (max 3, tap → `/memory`).
3. Messages: coach bubbles left (`surface`, 3 px `cardShadow`), user bubbles right (`violet`, white text), radius 20 with one small corner. Action cards inside a coach message (e.g. a swap: "Back squat → Leg press") with two buttons ("Swap them" lime-free: `secondary`; "Keep squats" `ghost`); applying shows a toast with Undo and uses the existing swap API.
4. Safety note (when the response's `safety` flag is set): a `skyTint` card "I’m a coach, not a doctor. For pain or health worries, talk to a professional."
5. Typing indicator: the mascot `think` (32 px) and three bouncing dots (static with Reduce Motion).
6. Quick replies above the input: "What to eat now?", "I’m tired", "Shorter workout". Input: text field (max 500), mic button (shows "Voice is coming soon" toast), send button (lime circle, the one lime action).
7. Errors: offline → `offline` toast and the message stays with "Tap to retry".

## Tests
Pure message-list reducer (send, typing, reply, error, retry) with tests. E2E with the function mocked.

## Done when
- [ ] Matches `Chat.jpg`. Non-Elite users are sent to the paywall.
- [ ] Closes #363.
