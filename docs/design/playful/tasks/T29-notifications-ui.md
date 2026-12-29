# T29 · Notifications inbox screen

| | |
|---|---|
| Issue | #364 |
| Depends on | T08, T18 (merged first) |
| Branch | `teamc/364-t29-notifications-ui` |
| Rules | [`RULES.md`](RULES.md): read it first |

> **Start only after Claude has merged the backend part of #364** (the inbox table, RLS and `send-reminders` writing to it). Read that PR for the table and fields.

## Goal
An inbox of what the coach told you, with one action per item.

## Read first
- `docs/DESIGN.md` §5.12 and §5.13
- Pictures: `screens/each/Notifs.jpg`, `Push.jpg`
- Prototype: `prototype/Notifs.html`
- `app/(app)/settings/reminders.tsx`

## Build
1. Route `app/(app)/notifications.tsx`, title "Notifications", "Mark all read" on the right. Turn on `FEATURES.notifications` (the Today bell and its unread dot).
2. Groups "Today" and "Earlier". Row: a 48 px rounded tile in the kind's tint with the mascot in the matching mood (workout → happy on `violetTint`, missed → sad on `coralTint`, record → cheer on `sunTint`, rest → sleep on `skyTint`, meal → happy on `tealTint`), title (Nunito 900 15), detail (`muted`), time, unread dot (`coral`), and one action button (Start / See / Move) that deep-links.
3. Bottom row: "Quiet hours 22:00 to 07:00. Max 3 a day." → `/settings/reminders`.
4. Empty state: the mascot `sleep`, "All caught up."

## Tests
Pure grouping (`today` / `earlier` by local date) and kind → tile/mood map, with tests.

## Done when
- [ ] Matches `Notifs.jpg`. The bell dot clears after Mark all read.
- [ ] Closes #364 together with the backend PR.
